import { createHash } from "node:crypto";
import {
  ObjectId,
  type Collection,
  type GridFSFile,
  type Binary,
} from "mongodb";
import {
  getDb,
  getMongoClient,
  PENDING_UPLOADS_COLLECTION,
  UPLOADS_BUCKET,
} from "@/lib/db";
import type { UploadMetadata } from "@/lib/files/repository";
import { checkFileHash } from "@/lib/files/virustotal";

export const UPLOAD_CHUNK_BYTES = 4 * 1024 * 1024;

const STALE_UPLOAD_MS = 24 * 60 * 60 * 1000;

type PendingUploadDoc = {
  _id: ObjectId;
  senderId: ObjectId;
  recipientId: ObjectId;
  fileName: string;
  contentType: string;
  size: number;
  chunkCount: number;
  createdAt: Date;
  verifying?: boolean;
  revision?: number;
};

async function pendingUploads(): Promise<
  Collection<PendingUploadDoc>
> {
  return (await getDb()).collection<PendingUploadDoc>(
    PENDING_UPLOADS_COLLECTION,
  );
}

async function chunksCollection() {
  return (await getDb()).collection(
    `${UPLOADS_BUCKET}.chunks`,
  );
}

async function removeStaleUploads(): Promise<void> {
  const collection = await pendingUploads();
  const chunks = await chunksCollection();
  const client = await getMongoClient();

  const stale = await collection
    .find({
      createdAt: {
        $lt: new Date(Date.now() - STALE_UPLOAD_MS),
      },
    })
    .toArray();

  for (const upload of stale) {
    const session = client.startSession();

    try {
      await session.withTransaction(async () => {
        const removed = await collection.findOneAndDelete(
          { _id: upload._id },
          { session },
        );

        if (removed) {
          await chunks.deleteMany(
            { files_id: upload._id },
            { session },
          );
        }
      });
    } finally {
      await session.endSession();
    }
  }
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
    chunkCount: Math.ceil(
      input.size / UPLOAD_CHUNK_BYTES,
    ),
    createdAt: new Date(),
    verifying: false,
    revision: 0,
  };

  await (await pendingUploads()).insertOne(upload);
  return upload;
}

export async function findPendingUpload(
  uploadId: string,
  senderId: string,
): Promise<PendingUploadDoc | null> {
  if (
    !ObjectId.isValid(uploadId) ||
    !ObjectId.isValid(senderId)
  ) {
    return null;
  }

  return (await pendingUploads()).findOne({
    _id: new ObjectId(uploadId),
    senderId: new ObjectId(senderId),
  });
}

export function expectedChunkBytes(
  upload: PendingUploadDoc,
  index: number,
): number | null {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= upload.chunkCount
  ) {
    return null;
  }

  return index === upload.chunkCount - 1
    ? upload.size - index * UPLOAD_CHUNK_BYTES
    : UPLOAD_CHUNK_BYTES;
}

export async function saveChunk(
  upload: PendingUploadDoc,
  index: number,
  data: Buffer,
): Promise<boolean> {
  const client = await getMongoClient();
  const collection = await pendingUploads();
  const chunks = await chunksCollection();
  const session = client.startSession();

  try {
    return await session.withTransaction(async () => {
      const updated = await collection.updateOne(
        {
          _id: upload._id,
          senderId: upload.senderId,
          verifying: { $ne: true },
        },
        { $inc: { revision: 1 } },
        { session },
      );

      if (updated.matchedCount === 0) return false;

      await chunks.updateOne(
        { files_id: upload._id, n: index },
        { $set: { data } },
        { upsert: true, session },
      );

      return true;
    });
  } finally {
    await session.endSession();
  }
}

export type CompleteResult =
  | {
      status: "completed";
      file: {
        id: string;
        name: string;
        size: number;
      };
    }
  | {
      status: "incomplete";
      received: number;
      expected: number;
    }
  | { status: "not_found" }
  | { status: "malicious" }
  | { status: "verifying" };

export async function completeUpload(
  uploadId: string,
  senderId: string,
): Promise<CompleteResult> {
  const upload = await findPendingUpload(
    uploadId,
    senderId,
  );

  if (!upload) return { status: "not_found" };

  const collection = await pendingUploads();
  const chunks = await chunksCollection();

  const locked = await collection.findOneAndUpdate(
    {
      _id: upload._id,
      verifying: { $ne: true },
    },
    { $set: { verifying: true } },
    { returnDocument: "after" },
  );

  if (!locked) return { status: "verifying" };

  try {
    const received = await chunks.countDocuments({
      files_id: upload._id,
    });

    if (received !== upload.chunkCount) {
      return {
        status: "incomplete",
        received,
        expected: upload.chunkCount,
      };
    }

    const hash = createHash("sha256");
    let index = 0;
    let totalBytes = 0;

    const cursor = chunks
      .find({ files_id: upload._id })
      .sort({ n: 1 });

    for await (const chunk of cursor) {
      const data = Buffer.isBuffer(chunk.data)
        ? chunk.data
        : Buffer.from(
            (chunk.data as Binary).value(),
          );

      if (
        chunk.n !== index ||
        data.length !== expectedChunkBytes(upload, index)
      ) {
        throw new Error("Invalid file chunk.");
      }

      hash.update(data);
      totalBytes += data.length;
      index++;
    }

    if (
      totalBytes !== upload.size ||
      index !== upload.chunkCount
    ) {
      throw new Error("File size mismatch.");
    }

    const sha256 = hash.digest("hex");
    const scanStatus = await checkFileHash(sha256);

    const client = await getMongoClient();
    const db = await getDb();
    const session = client.startSession();

    try {
      return await session.withTransaction(
        async (): Promise<CompleteResult> => {
          const claimed = await collection.findOneAndDelete(
            {
              _id: upload._id,
              verifying: true,
            },
            { session },
          );

          if (!claimed) {
            return { status: "not_found" };
          }

          if (scanStatus === "malicious") {
            await chunks.deleteMany(
              { files_id: upload._id },
              { session },
            );

            return { status: "malicious" };
          }

          const metadata: UploadMetadata = {
            senderId: upload.senderId,
            recipientId: upload.recipientId,
            originalName: upload.fileName,
            contentType: upload.contentType,
            scanStatus,
            sha256,
            scannedAt: new Date(),
          };

          const fileDoc: GridFSFile = {
            _id: upload._id,
            length: upload.size,
            chunkSize: UPLOAD_CHUNK_BYTES,
            uploadDate: new Date(),
            filename: upload.fileName,
            metadata,
          };

          await db
            .collection<GridFSFile>(
              `${UPLOADS_BUCKET}.files`,
            )
            .insertOne(fileDoc, { session });

          return {
            status: "completed",
            file: {
              id: upload._id.toHexString(),
              name: upload.fileName,
              size: upload.size,
            },
          };
        },
      );
    } finally {
      await session.endSession();
    }
  } finally {
    await collection.updateOne(
      { _id: upload._id },
      { $set: { verifying: false } },
    );
  }
}

export async function cancelUpload(
  uploadId: string,
  senderId: string,
): Promise<boolean> {
  const upload = await findPendingUpload(
    uploadId,
    senderId,
  );

  if (!upload) return false;

  const client = await getMongoClient();
  const collection = await pendingUploads();
  const chunks = await chunksCollection();
  const session = client.startSession();

  try {
    return await session.withTransaction(async () => {
      const removed = await collection.findOneAndDelete(
        {
          _id: upload._id,
          senderId: upload.senderId,
          verifying: { $ne: true },
        },
        { session },
      );

      if (!removed) return false;

      await chunks.deleteMany(
        { files_id: upload._id },
        { session },
      );

      return true;
    });
  } finally {
    await session.endSession();
  }
}
