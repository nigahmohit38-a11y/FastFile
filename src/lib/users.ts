import { MongoServerError, ObjectId, type Collection } from "mongodb";
import { getDb } from "@/lib/db";

export type UserDoc = {
  _id: ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
};

export type PublicUser = {
  id: string;
  name: string;
  email: string;
};

const SEARCH_LIMIT = 8;
const DUPLICATE_KEY_ERROR = 11000;

async function users(): Promise<Collection<UserDoc>> {
  return (await getDb()).collection<UserDoc>("users");
}

export function toPublicUser(user: Pick<UserDoc, "_id" | "name" | "email">): PublicUser {
  return { id: user._id.toHexString(), name: user.name, email: user.email };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function findUserByEmail(email: string): Promise<UserDoc | null> {
  return (await users()).findOne({ email: normalizeEmail(email) });
}

export async function findUserById(id: string): Promise<UserDoc | null> {
  if (!ObjectId.isValid(id)) return null;
  return (await users()).findOne({ _id: new ObjectId(id) });
}

/** Creates a user, or returns null when the email is already registered. */
export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
}): Promise<UserDoc | null> {
  const doc: UserDoc = {
    _id: new ObjectId(),
    name: input.name.trim(),
    email: normalizeEmail(input.email),
    passwordHash: input.passwordHash,
    createdAt: new Date(),
  };

  try {
    await (await users()).insertOne(doc);
    return doc;
  } catch (error) {
    if (error instanceof MongoServerError && error.code === DUPLICATE_KEY_ERROR) {
      return null;
    }
    throw error;
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Matches emails that start with the query, or names that contain it. */
export async function searchUsers(query: string, excludeUserId: string): Promise<PublicUser[]> {
  const pattern = escapeRegex(query.trim());
  const results = await (await users())
    .find(
      {
        _id: { $ne: new ObjectId(excludeUserId) },
        $or: [
          { email: { $regex: `^${pattern}`, $options: "i" } },
          { name: { $regex: pattern, $options: "i" } },
        ],
      },
      { projection: { name: 1, email: 1 } },
    )
    .sort({ name: 1 })
    .limit(SEARCH_LIMIT)
    .toArray();

  return results.map(toPublicUser);
}
