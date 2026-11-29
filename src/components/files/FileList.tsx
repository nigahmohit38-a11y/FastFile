import type { FileTransfer } from "@/lib/files/repository";
import { formatBytes, formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { CheckIcon } from "@/components/ui/icons";
import { DownloadButton } from "./DownloadButton";
import { FileTypeIcon } from "./FileTypeIcon";

export function FileList({
  files,
  direction,
}: {
  files: FileTransfer[];
  direction: "received" | "sent";
}) {
  const totalBytes = files.reduce(
    (sum, file) => sum + file.size,
    0,
  );

  return (
    <section
      aria-label={
        direction === "received"
          ? "Received files"
          : "Sent files"
      }
    >
      <p className="mb-3 text-sm text-muted">
        {files.length}{" "}
        {files.length === 1 ? "file" : "files"} ·{" "}
        {formatBytes(totalBytes)}
      </p>

      <ul className="flex flex-col gap-3">
        {files.map((file) => (
          <li key={file.id}>
            <FileRow file={file} direction={direction} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function FileRow({
  file,
  direction,
}: {
  file: FileTransfer;
  direction: "received" | "sent";
}) {
  const person =
    file.counterpart?.name ?? "Deleted user";

  const personEmail = file.counterpart?.email;

  return (
    <Card className="flex flex-col gap-4 p-4 transition hover:shadow-card-glow sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <FileTypeIcon contentType={file.contentType} />

        <div className="min-w-0 flex-1">
          <p
            className="truncate font-medium"
            title={file.name}
          >
            {file.name}
          </p>

          <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-muted">
            <span>{formatBytes(file.size)}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={file.uploadedAt}>
              {formatDate(file.uploadedAt)}
            </time>
          </p>

          <SecurityStatus status={file.scanStatus} />

          {direction === "sent" && (
            <DeliveryStatus
              downloadedAt={file.downloadedAt}
            />
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <p className="min-w-0 text-sm sm:max-w-56 sm:text-right">
          <span className="text-muted">
            {direction === "received" ? "From " : "To "}
          </span>

          <span
            className="font-medium text-ink"
            title={personEmail}
          >
            {person}
          </span>

          {personEmail && (
            <span className="block truncate text-xs text-muted">
              {personEmail}
            </span>
          )}
        </p>

        {!file.downloadedAt && (
          <DownloadButton
            fileId={file.id}
            fileName={file.name}
            scanStatus={file.scanStatus}
            direction={direction}
          />
        )}
      </div>
    </Card>
  );
}

function SecurityStatus({
  status,
}: {
  status: FileTransfer["scanStatus"];
}) {
  if (status === "clean") {
    return (
      <div className="mt-2">
        <Badge tone="success">
          <CheckIcon className="size-3" />
          VirusTotal: No threats detected
        </Badge>
      </div>
    );
  }

  return (
    <div className="mt-2">
      <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-500">
        {status === "unavailable"
          ? "Security check unavailable"
          : "Unverified file"}
      </span>

      <p className="mt-1 text-xs text-muted">
        VirusTotal could not verify this file.
      </p>
    </div>
  );
}

function DeliveryStatus({
  downloadedAt,
}: {
  downloadedAt: string | null;
}) {
  if (!downloadedAt) {
    return (
      <Badge tone="primary" className="mt-2">
        Waiting to be downloaded
      </Badge>
    );
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
      <Badge tone="success">
        <CheckIcon className="size-3" />
        Downloaded &amp; deleted
      </Badge>

      <time
        dateTime={downloadedAt}
        className="text-xs text-muted"
      >
        {formatDate(downloadedAt)}
      </time>
    </div>
  );
}

export function FileListSkeleton() {
  return (
    <div
      className="flex flex-col gap-3"
      aria-busy="true"
      aria-label="Loading files"
    >
      <Skeleton className="mb-1 h-4 w-32" />

      {[0, 1, 2].map((key) => (
        <Card
          key={key}
          className="flex items-center gap-3.5 p-4"
        >
          <Skeleton className="size-11 rounded-xl" />

          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3 max-w-72" />
            <Skeleton className="h-3 w-1/3 max-w-40" />
          </div>

          <Skeleton className="hidden h-9 w-28 sm:block" />
        </Card>
      ))}
    </div>
  );
}
