import { NextResponse } from "next/server";
import { burnPasswordCheck, verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { parseCredentials } from "@/lib/auth/validation";
import { jsonError, readJson } from "@/lib/http";
import { findUserByEmail, toPublicUser } from "@/lib/users";

const INVALID_LOGIN = "Incorrect email or password.";

export async function POST(request: Request) {
  const parsed = parseCredentials(await readJson(request));
  if (!parsed.ok) return jsonError(400, parsed.error);

  const { email, password } = parsed.data;
  const user = await findUserByEmail(email);
  if (!user) {
    await burnPasswordCheck(password);
    return jsonError(401, INVALID_LOGIN);
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    return jsonError(401, INVALID_LOGIN);
  }

  await createSession(user._id.toHexString());
  return NextResponse.json({ user: toPublicUser(user) });
}
