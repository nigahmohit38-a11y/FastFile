import type { Readable } from "node:stream";
import { ObjectId, type Document, type GridFSFile } from "mongodb";
import { getDb, getUploadsBucket, UPLOADS_BUCKET } from "@/lib/db";
import { toPublicUser, type PublicUser } from "@/lib/users";

const DEFAULT_MAX_UPLOAD_MB = 100;

export type UploadMetadata = {
  senderId: ObjectId;
  recipientId: ObjectId;
  originalName: string;
  contentType: string;
  /** Set when the recipient finishes downloading; the file's bytes are deleted at that point. */
  downloadedAt?: Date;
};

const NOT_DOWNLOADED = { "metadata.downloadedAt": { $exists: false } };

export type FileTransfer = {
  id: string;
  name: string;
  contentType: string;
  size: number;
  uploadedAt: string;
  /** When the recipient downloaded it (and its contents were deleted), or null. */
  downloadedAt: string | null;
  /** The other side of the transfer: the sender in the inbox, the recipient in "sent". */
  counterpart: PublicUser | null;
};

export type StoredFile = {
  id: ObjectId;
  name: string;
  contentType: string;
  size: number;
  /** True when the requesting user is the recipient, so the download should consume it. */
  requestedByRecipient: boolean;
};

export function getMaxUploadBytes(): number {
  const mb = Number(process.env.MAX_UPLOAD_MB);
  return (Number.isFinite(mb) && mb > 0 ? mb : DEFAULT_MAX_UPLOAD_MB) * 1024 * 1024;
}

/** Strips any path, control characters and excess length from a client-supplied name. */
export function sanitizeFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "";
  return base
    .replace(/[\u0000-\u001f\u007f"<>|:*?]/g, "")
    .trim()
    .slice(-200);
}

/** Returns the file only if `userId` sent or received it and it hasn't been downloaded yet. */
export async function findFileForUser(fileId: string, userId: string): Promise<StoredFile | null> {
  if (!ObjectId.isValid(fileId) || !ObjectId.isValid(userId)) return null;
  const user = new ObjectId(userId);

  const db = await getDb();
  const file = await db.collection<GridFSFile>(`${UPLOADS_BUCKET}.files`).findOne({
    _id: new ObjectId(fileId),
    ...NOT_DOWNLOADED,
    $or: [{ "metadata.senderId": user }, { "metadata.recipientId": user }],
  });
  if (!file) return null;

  const metadata = file.metadata as UploadMetadata;
  return {
    id: file._id,
    name: metadata.originalName,
    contentType: metadata.contentType,
    size: file.length,
    requestedByRecipient: metadata.recipientId.equals(user),
  };
}

/**
 * Marks a file as downloaded, then deletes its contents. The file record stays so the
 * sender can still see it was delivered, but nobody can download it again.
 */
export async function consumeFile(id: ObjectId): Promise<void> {
  const db = await getDb();
  const { modifiedCount } = await db
    .collection(`${UPLOADS_BUCKET}.files`)
    .updateOne({ _id: id, ...NOT_DOWNLOADED }, { $set: { "metadata.downloadedAt": new Date() } });
  if (modifiedCount === 0) return;
  await db.collection(`${UPLOADS_BUCKET}.chunks`).deleteMany({ files_id: id });
}

export async function openFileStream(id: ObjectId): Promise<Readable> {
  return (await getUploadsBucket()).openDownloadStream(id);
}

async function listTransfers(
  userId: string,
  direction: "received" | "sent",
): Promise<FileTransfer[]> {
  if (!ObjectId.isValid(userId)) return [];
  const ownField = direction === "received" ? "metadata.recipientId" : "metadata.senderId";
  const otherField = direction === "received" ? "metadata.senderId" : "metadata.recipientId";

  const db = await getDb();
  const rows = await db
    .collection(`${UPLOADS_BUCKET}.files`)
    .aggregate<Document>([
      {
        $match: {
          [ownField]: new ObjectId(userId),
          // Downloaded files leave the inbox but stay in "sent" as a delivery record.
          ...(direction === "received" ? NOT_DOWNLOADED : {}),
        },
      },
      { $sort: { uploadDate: -1 } },
      {
        $lookup: {
          from: "users",
          localField: otherField,
          foreignField: "_id",
          as: "counterpart",
          pipeline: [{ $project: { name: 1, email: 1 } }],
        },
      },
    ])
    .toArray();

  return rows.map((row) => {
    const metadata = row.metadata as UploadMetadata;
    const other = (row.counterpart as { _id: ObjectId; name: string; email: string }[])[0];
    return {
      id: (row._id as ObjectId).toHexString(),
      name: metadata.originalName,
      contentType: metadata.contentType,
      size: row.length as number,
      uploadedAt: (row.uploadDate as Date).toISOString(),
      downloadedAt: metadata.downloadedAt ? metadata.downloadedAt.toISOString() : null,
      counterpart: other ? toPublicUser(other) : null,
    };
  });
}

export function listReceivedFiles(userId: string): Promise<FileTransfer[]> {
  return listTransfers(userId, "received");
}

export function listSentFiles(userId: string): Promise<FileTransfer[]> {
  return listTransfers(userId, "sent");
}
