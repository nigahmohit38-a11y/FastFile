const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 72; // bcrypt ignores bytes beyond 72
const NAME_MAX_LENGTH = 60;
const EMAIL_MAX_LENGTH = 254;

export type Credentials = { email: string; password: string };
export type SignupInput = Credentials & { name: string };

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

function readString(body: unknown, key: string): string {
  if (typeof body !== "object" || body === null) return "";
  const value = (body as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}

export function parseCredentials(body: unknown): Result<Credentials> {
  const email = readString(body, "email").trim();
  const password = readString(body, "password");

  if (!email || !password) {
    return { ok: false, error: "Email and password are required." };
  }
  return { ok: true, data: { email, password } };
}

export function parseSignup(body: unknown): Result<SignupInput> {
  const name = readString(body, "name").trim();
  const email = readString(body, "email").trim();
  const password = readString(body, "password");

  if (!name || name.length > NAME_MAX_LENGTH) {
    return { ok: false, error: `Name is required (up to ${NAME_MAX_LENGTH} characters).` };
  }
  if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { ok: false, error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.` };
  }
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) {
    return { ok: false, error: "Password is too long." };
  }
  return { ok: true, data: { name, email, password } };
}
