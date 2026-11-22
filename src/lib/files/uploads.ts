import { ObjectId, type Collection, type GridFSFile } from "mongodb";
import { getDb, PENDING_UPLOADS_COLLECTION, UPLOADS_BUCKET } from "@/lib/db";
import type { UploadMetadata } from "@/lib/files/repository";

/**
 * Size of each piece the browser uploads, which is also the GridFS chunk size.
 * Kept under Vercel's 4.5 MB request body limit so uploads work there too.
 */
export const UPLOAD_CHUNK_BYTES = 4 * 1024 * 1024;

/** Unfinished uploads older than this are deleted, along with their chunks. */
const STALE_UPLOAD_MS = 24 * 60 * 60 * 1000;

/**
 * An upload in progress. Its chunks are written straight into the GridFS chunks
 * collection under this id; the GridFS file record is only created on completion,
 * so unfinished files never show up in anyone's inbox.
 */
type PendingUploadDoc = {
  _id: ObjectId;
  senderId: ObjectId;
  recipientId: ObjectId;
  fileName: string;
  contentType: string;
  size: number;
  chunkCount: number;
  createdAt: Date;
};

async function pendingUploads(): Promise<Collection<PendingUploadDoc>> {
  return (await getDb()).collection<PendingUploadDoc>(PENDING_UPLOADS_COLLECTION);
}

async function chunksCollection() {
  return (await getDb()).collection(`${UPLOADS_BUCKET}.chunks`);
}

async function removeStaleUploads(): Promise<void> {
  const collection = await pendingUploads();
  const stale = await collection
    .find({ createdAt: { $lt: new Date(Date.now() - STALE_UPLOAD_MS) } }, { projection: { _id: 1 } })
    .toArray();
  if (stale.length === 0) return;

  const ids = stale.map((upload) => upload._id);
  await (await chunksCollection()).deleteMany({ files_id: { $in: ids } });
  await collection.deleteMany({ _id: { $in: ids } });
}

export async function startUpload(input: {
  senderId: string;
  recipientId: string;
  fileName: string;
  contentType: string;
  size: number;
}): Promise<PendingUploadDoc> {
  await removeStaleUploads();

  const upload: PendingUploadDoc = {
    _id: new ObjectId(),
    senderId: new ObjectId(input.senderId),
    recipientId: new ObjectId(input.recipientId),
    fileName: input.fileName,
    contentType: input.contentType,
    size: input.size,
    chunkCount: Math.ceil(input.size / UPLOAD_CHUNK_BYTES),
    createdAt: new Date(),
  };
  await (await pendingUploads()).insertOne(upload);
  return upload;
}

/** Finds an upload in progress, only if `senderId` started it. */
export async function findPendingUpload(
  uploadId: string,
  senderId: string,
): Promise<PendingUploadDoc | null> {
  if (!ObjectId.isValid(uploadId) || !ObjectId.isValid(senderId)) return null;
  return (await pendingUploads()).findOne({
    _id: new ObjectId(uploadId),
    senderId: new ObjectId(senderId),
  });
}

/** Exact byte length chunk `index` must have, or null when the index is out of range. */
export function expectedChunkBytes(upload: PendingUploadDoc, index: number): number | null {
  if (!Number.isInteger(index) || index < 0 || index >= upload.chunkCount) return null;
  const isLast = index === upload.chunkCount - 1;
  return isLast ? upload.size - index * UPLOAD_CHUNK_BYTES : UPLOAD_CHUNK_BYTES;
}

/** Stores one chunk. Re-sending the same chunk (a retry) overwrites it. */
export async function saveChunk(upload: PendingUploadDoc, index: number, data: Buffer): Promise<void> {
  await (await chunksCollection()).updateOne(
    { files_id: upload._id, n: index },
    { $set: { data } },
    { upsert: true },
  );
}

export type CompleteResult =
  | { status: "completed"; file: { id: string; name: string; size: number } }
  | { status: "incomplete"; received: number; expected: number }
  | { status: "not_found" };

/**
 * Publishes the file once every chunk has arrived: creates the GridFS file record,
 * after which it appears in the recipient's inbox and can be downloaded.
 */
export async function completeUpload(uploadId: string, senderId: string): Promise<CompleteResult> {
  const upload = await findPendingUpload(uploadId, senderId);
  if (!upload) return { status: "not_found" };

  const received = await (await chunksCollection()).countDocuments({ files_id: upload._id });
  if (received !== upload.chunkCount) {
    return { status: "incomplete", received, expected: upload.chunkCount };
  }

  // Claim the upload atomically so two simultaneous "complete" calls can't both publish it.
  const claimed = await (await pendingUploads()).findOneAndDelete({ _id: upload._id });
  if (!claimed) return { status: "not_found" };

  const metadata: UploadMetadata = {
    senderId: upload.senderId,
    recipientId: upload.recipientId,
    originalName: upload.fileName,
    contentType: upload.contentType,
  };
  const fileDoc: GridFSFile = {
    _id: upload._id,
    length: upload.size,
    chunkSize: UPLOAD_CHUNK_BYTES,
    uploadDate: new Date(),
    filename: upload.fileName,
    metadata,
  };
  await (await getDb()).collection<GridFSFile>(`${UPLOADS_BUCKET}.files`).insertOne(fileDoc);

  return {
    status: "completed",
    file: { id: upload._id.toHexString(), name: upload.fileName, size: upload.size },
  };
}

/** Cancels an upload in progress and deletes its chunks. Returns false if it wasn't found. */
export async function cancelUpload(uploadId: string, senderId: string): Promise<boolean> {
  const upload = await findPendingUpload(uploadId, senderId);
  if (!upload) return false;

  await (await pendingUploads()).deleteOne({ _id: upload._id });
  await (await chunksCollection()).deleteMany({ files_id: upload._id });
  return true;
}
