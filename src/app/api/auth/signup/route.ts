import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { parseSignup } from "@/lib/auth/validation";
import { jsonError, readJson } from "@/lib/http";
import { createUser, toPublicUser } from "@/lib/users";

export async function POST(request: Request) {
  const parsed = parseSignup(await readJson(request));
  if (!parsed.ok) return jsonError(400, parsed.error);

  const { name, email, password } = parsed.data;
  const user = await createUser({ name, email, passwordHash: await hashPassword(password) });
  if (!user) return jsonError(409, "An account with this email already exists.");

  await createSession(user._id.toHexString());
  return NextResponse.json({ user: toPublicUser(user) }, { status: 201 });
}
