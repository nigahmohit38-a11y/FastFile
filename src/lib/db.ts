import { GridFSBucket, MongoClient, type Db } from "mongodb";

const DB_NAME = "fastfile";
export const UPLOADS_BUCKET = "uploads";
export const PENDING_UPLOADS_COLLECTION = "pendingUploads";

type MongoCache = { client: MongoClient; db: Promise<Db> };

// Reuse one client across hot reloads in dev and across requests in production.
const globalForMongo = globalThis as typeof globalThis & {
  _fastfileMongo?: MongoCache;
};

async function ensureIndexes(db: Db) {
  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db
      .collection(`${UPLOADS_BUCKET}.files`)
      .createIndex({ "metadata.recipientId": 1, uploadDate: -1 }),
    db
      .collection(`${UPLOADS_BUCKET}.files`)
      .createIndex({ "metadata.senderId": 1, uploadDate: -1 }),
    // GridFS's own chunk index; chunked uploads write chunks directly, so create it here too.
    db.collection(`${UPLOADS_BUCKET}.chunks`).createIndex({ files_id: 1, n: 1 }, { unique: true }),
    db.collection(PENDING_UPLOADS_COLLECTION).createIndex({ createdAt: 1 }),
  ]);
}

function connect(): MongoCache {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI is not set. Copy .env.example to .env.local and fill it in.",
    );
  }

  const client = new MongoClient(uri);
  const db = client.connect().then(async (connected) => {
    const database = connected.db(DB_NAME);
    await ensureIndexes(database);
    return database;
  });

  // Drop a failed connection so the next request retries instead of reusing the rejection.
  db.catch(() => {
    globalForMongo._fastfileMongo = undefined;
  });

  return { client, db };
}

export function getDb(): Promise<Db> {
  globalForMongo._fastfileMongo ??= connect();
  return globalForMongo._fastfileMongo.db;
}

export async function getUploadsBucket(): Promise<GridFSBucket> {
  return new GridFSBucket(await getDb(), { bucketName: UPLOADS_BUCKET });
}

export async function getMongoClient(): Promise<MongoClient> {
  await getDb();
  return globalForMongo._fastfileMongo!.client;
}
