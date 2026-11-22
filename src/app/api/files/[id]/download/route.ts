import { Readable } from "node:stream";
import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { consumeFile, findFileForUser, openFileStream } from "@/lib/files/repository";
import { jsonError } from "@/lib/http";

function contentDisposition(fileName: string): string {
  const asciiFallback = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/files/[id]/download">) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");

  const { id } = await ctx.params;
  // Files the user isn't part of look identical to missing ones.
  const file = await findFileForUser(id, user.id);
  if (!file) return jsonError(404, "File not found.");

  const stream = await openFileStream(file.id);
  if (file.requestedByRecipient) {
    // "end" only fires once every byte has been read; a cancelled or failed download
    // destroys the stream without it, so the recipient can try again.
    stream.once("end", () => {
      consumeFile(file.id).catch((error: unknown) => {
        console.error("Failed to delete downloaded file", file.id, error);
      });
    });
  }
  return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, {
    headers: {
      "Content-Type": file.contentType,
      "Content-Length": String(file.size),
      "Content-Disposition": contentDisposition(file.name),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
