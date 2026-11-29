import { Readable } from "node:stream";
import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import {
  consumeFile,
  findFileForUser,
  openFileStream,
} from "@/lib/files/repository";
import { jsonError } from "@/lib/http";

function contentDisposition(fileName: string): string {
  const asciiFallback = fileName
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/["\\]/g, "_");

  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (char) =>
      `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/files/[id]/download">,
) {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError(401, "Please sign in.");
  }

  const { id } = await ctx.params;
  const file = await findFileForUser(id, user.id);

  if (!file) {
    return jsonError(404, "File not found.");
  }

  const acknowledged =
    request.nextUrl.searchParams.get("acknowledged") === "true";

  if (file.scanStatus !== "clean" && !acknowledged) {
    return jsonError(
      403,
      "Security warning: This file has not been verified by VirusTotal. Acknowledgement is required before downloading.",
    );
  }

  const stream = await openFileStream(file.id);

  if (file.requestedByRecipient) {
    stream.once("end", () => {
      consumeFile(file.id).catch((error: unknown) => {
        console.error(
          "Failed to delete downloaded file",
          file.id,
          error,
        );
      });
    });
  }

  return new Response(
    Readable.toWeb(stream) as ReadableStream<Uint8Array>,
    {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Length": String(file.size),
        "Content-Disposition": contentDisposition(file.name),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    },
  );
}
