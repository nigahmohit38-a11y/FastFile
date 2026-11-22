import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { cancelUpload } from "@/lib/files/uploads";
import { jsonError } from "@/lib/http";

/** Cancels an unfinished upload and deletes the chunks already sent. */
export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/files/uploads/[id]">) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");

  const { id } = await ctx.params;
  if (!(await cancelUpload(id, user.id))) return jsonError(404, "Upload not found.");
  return NextResponse.json({ ok: true });
}
