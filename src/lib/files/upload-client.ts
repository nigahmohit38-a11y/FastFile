// Browser-side chunked uploader: start an upload, send the file in pieces, then complete it.

const MAX_ATTEMPTS_PER_CHUNK = 3;

class UploadError extends Error {
  constructor(
    message: string,
    /** Network failures and 5xx responses are worth retrying; 4xx means the request is wrong. */
    readonly retryable: boolean,
  ) {
    super(message);
  }
}

class UploadCancelledError extends Error {
  constructor() {
    super("Upload cancelled.");
  }
}

async function errorMessage(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  return body?.error ?? `Upload failed (HTTP ${response.status}).`;
}

async function postJson<T>(url: string, body: unknown, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new UploadError(await errorMessage(response), response.status >= 500);
  return (await response.json()) as T;
}

/** Sends one chunk with XMLHttpRequest, which (unlike fetch) reports upload progress. */
function putChunk(
  url: string,
  chunk: Blob,
  signal: AbortSignal,
  onProgress: (loaded: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    const settle = () => signal.removeEventListener("abort", abort);

    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.responseType = "json";
    xhr.upload.onprogress = (event) => onProgress(event.loaded);
    xhr.onload = () => {
      settle();
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }
      const body = xhr.response as { error?: string } | null;
      reject(
        new UploadError(body?.error ?? `Upload failed (HTTP ${xhr.status}).`, xhr.status >= 500),
      );
    };
    xhr.onerror = () => {
      settle();
      reject(new UploadError("Network error. Check your connection and try again.", true));
    };
    xhr.onabort = () => {
      settle();
      reject(new UploadCancelledError());
    };
    xhr.send(chunk);
  });
}

async function putChunkWithRetry(
  url: string,
  chunk: Blob,
  signal: AbortSignal,
  onProgress: (loaded: number) => void,
): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await putChunk(url, chunk, signal, onProgress);
      return;
    } catch (error) {
      const retryable = error instanceof UploadError && error.retryable;
      if (!retryable || attempt >= MAX_ATTEMPTS_PER_CHUNK) throw error;
      onProgress(0);
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
}

/**
 * Uploads `file` to `recipientId` in chunks small enough for any host's request limit.
 * Reports overall progress in bytes. If anything fails or `signal` aborts, the
 * partial upload is deleted on the server.
 */
export async function uploadFileInChunks(
  file: File,
  recipientId: string,
  signal: AbortSignal,
  onProgress: (loaded: number, total: number) => void,
): Promise<void> {
  const { uploadId, chunkSize, chunkCount } = await postJson<{
    uploadId: string;
    chunkSize: number;
    chunkCount: number;
  }>("/api/files/uploads", { recipientId, fileName: file.name, size: file.size }, signal);

  try {
    for (let index = 0; index < chunkCount; index += 1) {
      const start = index * chunkSize;
      const chunk = file.slice(start, Math.min(start + chunkSize, file.size));
      await putChunkWithRetry(`/api/files/uploads/${uploadId}/chunks/${index}`, chunk, signal, (loaded) =>
        onProgress(start + loaded, file.size),
      );
    }
    await postJson(`/api/files/uploads/${uploadId}/complete`, {}, signal);
    onProgress(file.size, file.size);
  } catch (error) {
    // keepalive lets the cleanup request finish even if the user leaves the page.
    fetch(`/api/files/uploads/${uploadId}`, { method: "DELETE", keepalive: true }).catch(
      (cleanupError: unknown) => console.error("Failed to cancel upload", cleanupError),
    );
    throw signal.aborted ? new UploadCancelledError() : error;
  }
}
