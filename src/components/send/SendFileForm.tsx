"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { uploadFileInChunks } from "@/lib/files/upload-client";
import type { PublicUser } from "@/lib/users";
import { formatBytes } from "@/lib/format";
import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SendIcon } from "@/components/ui/icons";
import { FileDropzone } from "./FileDropzone";
import { RecipientSearch } from "./RecipientSearch";

type Status =
  | { kind: "idle" }
  | { kind: "uploading"; loaded: number; total: number }
  | { kind: "success"; fileName: string; recipient: PublicUser }
  | { kind: "error"; message: string };

export function SendFileForm({ maxBytes }: { maxBytes: number }) {
  const router = useRouter();
  const [recipient, setRecipient] = useState<PublicUser | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const abortRef = useRef<AbortController | null>(null);

  const uploading = status.kind === "uploading";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recipient || !file) return;

    setStatus({ kind: "uploading", loaded: 0, total: file.size });
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await uploadFileInChunks(file, recipient.id, controller.signal, (loaded, total) =>
        setStatus({ kind: "uploading", loaded, total }),
      );
      setStatus({ kind: "success", fileName: file.name, recipient });
      setFile(null);
      router.refresh();
    } catch (error) {
      setStatus({
        kind: "error",
        message: error instanceof Error ? error.message : "Upload failed.",
      });
    } finally {
      abortRef.current = null;
    }
  }

  function reset() {
    setRecipient(null);
    setFile(null);
    setStatus({ kind: "idle" });
  }

  if (status.kind === "success") {
    return (
      <Card glow className="mx-auto max-w-2xl space-y-6 p-5 text-center sm:p-8">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full border border-success/50 bg-success/10 text-3xl text-success">
          <SendIcon />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-xl font-semibold tracking-wide">File sent!</h2>
          <p className="text-sm break-words text-muted">
            <span className="text-ink">{status.fileName}</span> is now in{" "}
            <span className="text-ink">{status.recipient.name}</span>’s inbox.
          </p>
        </div>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Button onClick={reset}>Send another file</Button>
          <ButtonLink href="/sent" variant="secondary">
            View sent files
          </ButtonLink>
        </div>
      </Card>
    );
  }

  const percent = uploading && status.total > 0 ? (status.loaded / status.total) * 100 : 0;

  return (
    <Card glow className="mx-auto max-w-2xl p-5 sm:p-8">
      <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
        <RecipientSearch value={recipient} onChange={setRecipient} disabled={uploading} />

        <FileDropzone
          file={file}
          maxBytes={maxBytes}
          disabled={uploading}
          onChange={(next) => {
            setFile(next);
            if (status.kind === "error") setStatus({ kind: "idle" });
          }}
          onReject={(message) => setStatus({ kind: "error", message })}
        />

        {status.kind === "error" && <Alert>{status.message}</Alert>}

        {uploading && (
          <div className="space-y-2" aria-live="polite">
            <div className="flex justify-between text-xs text-muted">
              <span>Uploading…</span>
              <span>
                {formatBytes(status.loaded)} / {formatBytes(status.total)} · {Math.round(percent)}%
              </span>
            </div>
            <ProgressBar value={percent} label="Upload progress" />
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {uploading && (
            <Button variant="danger" onClick={() => abortRef.current?.abort()}>
              Cancel
            </Button>
          )}
          <Button type="submit" size="lg" disabled={!recipient || !file} loading={uploading}>
            {!uploading && <SendIcon className="size-4" />}
            {uploading ? "Sending…" : "Send file"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
