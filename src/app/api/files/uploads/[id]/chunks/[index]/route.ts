import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import {
  expectedChunkBytes,
  findPendingUpload,
  saveChunk,
} from "@/lib/files/uploads";
import { jsonError } from "@/lib/http";

export async function PUT(
  request: NextRequest,
  ctx: RouteContext<"/api/files/uploads/[id]/chunks/[index]">,
) {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError(401, "Please sign in.");
  }

  const { id, index: rawIndex } = await ctx.params;
  const upload = await findPendingUpload(id, user.id);

  if (!upload) {
    return jsonError(404, "Upload not found.");
  }

  if (upload.verifying) {
    return jsonError(409, "File verification is in progress.");
  }

  const index = Number(rawIndex);
  const expected = expectedChunkBytes(upload, index);

  if (expected === null) {
    return jsonError(400, "Invalid chunk number.");
  }

  if (Number(request.headers.get("content-length")) !== expected) {
    return jsonError(
      400,
      `Chunk ${index} must be exactly ${expected} bytes.`,
    );
  }

  const data = Buffer.from(await request.arrayBuffer());

  if (data.length !== expected) {
    return jsonError(
      400,
      `Chunk ${index} must be exactly ${expected} bytes.`,
    );
  }

  const saved = await saveChunk(upload, index, data);

  if (!saved) {
    return jsonError(
      409,
      "Upload is no longer accepting chunks.",
    );
  }

  return NextResponse.json({ ok: true });
}
