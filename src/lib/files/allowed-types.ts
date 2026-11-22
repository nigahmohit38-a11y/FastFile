// Shared by the browser (file picker, early checks) and the server (authoritative check).
// The server derives the stored content type from the extension, never from the client.

export type FileCategory = "image" | "video" | "audio" | "document" | "archive";

type FileTypeInfo = { mime: string; category: FileCategory };

const FILE_TYPES: Record<string, FileTypeInfo> = {
  jpg: { mime: "image/jpeg", category: "image" },
  jpeg: { mime: "image/jpeg", category: "image" },
  png: { mime: "image/png", category: "image" },
  gif: { mime: "image/gif", category: "image" },
  webp: { mime: "image/webp", category: "image" },
  svg: { mime: "image/svg+xml", category: "image" },
  heic: { mime: "image/heic", category: "image" },

  mp4: { mime: "video/mp4", category: "video" },
  mov: { mime: "video/quicktime", category: "video" },
  webm: { mime: "video/webm", category: "video" },
  mkv: { mime: "video/x-matroska", category: "video" },
  avi: { mime: "video/x-msvideo", category: "video" },

  mp3: { mime: "audio/mpeg", category: "audio" },
  wav: { mime: "audio/wav", category: "audio" },
  m4a: { mime: "audio/mp4", category: "audio" },
  ogg: { mime: "audio/ogg", category: "audio" },

  pdf: { mime: "application/pdf", category: "document" },
  doc: { mime: "application/msword", category: "document" },
  docx: {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    category: "document",
  },
  xls: { mime: "application/vnd.ms-excel", category: "document" },
  xlsx: {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    category: "document",
  },
  ppt: { mime: "application/vnd.ms-powerpoint", category: "document" },
  pptx: {
    mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    category: "document",
  },
  txt: { mime: "text/plain", category: "document" },
  csv: { mime: "text/csv", category: "document" },
  md: { mime: "text/markdown", category: "document" },
  rtf: { mime: "application/rtf", category: "document" },

  zip: { mime: "application/zip", category: "archive" },
  rar: { mime: "application/vnd.rar", category: "archive" },
  "7z": { mime: "application/x-7z-compressed", category: "archive" },
};

export const ALLOWED_EXTENSIONS = Object.keys(FILE_TYPES);

/** Value for an <input type="file" accept="…"> attribute. */
export const ACCEPT_ATTRIBUTE = ALLOWED_EXTENSIONS.map((ext) => `.${ext}`).join(",");

export function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot + 1).toLowerCase();
}

export function getFileTypeInfo(fileName: string): FileTypeInfo | null {
  return FILE_TYPES[getExtension(fileName)] ?? null;
}

export function categoryForMime(mime: string): FileCategory {
  return Object.values(FILE_TYPES).find((info) => info.mime === mime)?.category ?? "document";
}
