"use client";

import { buttonClasses } from "@/components/ui/Button";
import { DownloadIcon } from "@/components/ui/icons";
import type { VerificationStatus } from "@/lib/files/repository";

export function DownloadButton({
  fileId,
  fileName,
  scanStatus = "unknown",
  direction = "received",
}: {
  fileId: string;
  fileName: string;
  scanStatus?: VerificationStatus;
  direction?: "received" | "sent";
}) {
  const unverified = scanStatus !== "clean";

  const downloadUrl = `/api/files/${fileId}/download${
    unverified ? "?acknowledged=true" : ""
  }`;

  return (
    <a
      href={downloadUrl}
      download
      aria-label={`Download ${fileName}`}
      onClick={(event) => {
        if (unverified) {
          const confirmed = window.confirm(
            "SECURITY WARNING\n\n" +
              "VirusTotal could not verify this file.\n" +
              "It may contain harmful content.\n\n" +
              "Cancel if you do not trust the file.\n\n" +
              "Do you acknowledge this warning?"
          );

          if (!confirmed) {
            event.preventDefault();
          }
        }
      }}
      className={buttonClasses({
        size: "sm",
        variant:
          direction === "sent" ? "secondary" : "primary",
      })}
    >
      <DownloadIcon className="size-4" />
      Download
    </a>
  );
}
