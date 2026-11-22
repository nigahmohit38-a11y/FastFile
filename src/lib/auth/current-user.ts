import { redirect } from "next/navigation";
import { cache } from "react";
import { getSessionUserId } from "@/lib/auth/session";
import { findUserById, toPublicUser, type PublicUser } from "@/lib/users";

/** The signed-in user, or null. Deduplicated within a single request. */
export const getCurrentUser = cache(async (): Promise<PublicUser | null> => {
  const userId = await getSessionUserId();
  if (!userId) return null;

  const user = await findUserById(userId);
  return user ? toPublicUser(user) : null;
});

/** For pages: the signed-in user, or a redirect to the login page. */
export async function requireUser(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
