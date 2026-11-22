import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getFileTypeInfo } from "@/lib/files/allowed-types";
import { getMaxUploadBytes, sanitizeFileName } from "@/lib/files/repository";
import { startUpload, UPLOAD_CHUNK_BYTES } from "@/lib/files/uploads";
import { formatBytes } from "@/lib/format";
import { jsonError, readJson } from "@/lib/http";
import { findUserById } from "@/lib/users";

/**
 * Starts a chunked upload. Body: `{ recipientId, fileName, size }`.
 * Returns the upload id and chunk size; the client then PUTs each chunk and calls /complete.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");

  const body = await readJson(request);
  if (typeof body !== "object" || body === null) return jsonError(400, "Invalid request.");
  const { recipientId, fileName: rawName, size } = body as Record<string, unknown>;

  const fileName = typeof rawName === "string" ? sanitizeFileName(rawName) : "";
  if (!fileName) return jsonError(400, "File name is required.");

  const fileType = getFileTypeInfo(fileName);
  if (!fileType) return jsonError(415, "This file type isn't supported.");

  const maxBytes = getMaxUploadBytes();
  if (typeof size !== "number" || !Number.isInteger(size) || size <= 0) {
    return jsonError(400, "The file is empty.");
  }
  if (size > maxBytes) return jsonError(413, `Files can be at most ${formatBytes(maxBytes)}.`);

  const recipient = await findUserById(typeof recipientId === "string" ? recipientId : "");
  if (!recipient) return jsonError(404, "That recipient doesn't exist.");
  if (recipient._id.toHexString() === user.id) {
    return jsonError(400, "You can't send a file to yourself.");
  }

  const upload = await startUpload({
    senderId: user.id,
    recipientId: recipient._id.toHexString(),
    fileName,
    contentType: fileType.mime,
    size,
  });

  return NextResponse.json(
    {
      uploadId: upload._id.toHexString(),
      chunkSize: UPLOAD_CHUNK_BYTES,
      chunkCount: upload.chunkCount,
    },
    { status: 201 },
  );
}
