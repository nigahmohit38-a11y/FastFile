import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { completeUpload } from "@/lib/files/uploads";
import { jsonError } from "@/lib/http";

export async function POST(
  _request: NextRequest,
  ctx: RouteContext<"/api/files/uploads/[id]/complete">,
) {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError(401, "Please sign in.");
  }

  const { id } = await ctx.params;
  const result = await completeUpload(id, user.id);

  switch (result.status) {
    case "completed":
      return NextResponse.json(
        { file: result.file },
        { status: 201 },
      );

    case "incomplete":
      return jsonError(
        409,
        `Upload is missing chunks (${result.received} of ${result.expected} received).`,
      );

    case "not_found":
      return jsonError(404, "Upload not found.");

    case "malicious":
      return jsonError(
        422,
        "Upload blocked: VirusTotal detected a potential security threat.",
      );

    case "verifying":
      return jsonError(
        409,
        "File security verification is already in progress.",
      );
  }
}
