"use client";

import { useState } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { CheckIcon, DownloadIcon } from "@/components/ui/icons";

/**
 * Download link for the recipient. Downloading deletes the file from the server,
 * so once clicked the button turns into a "Downloaded" label.
 */
export function DownloadButton({ fileId, fileName }: { fileId: string; fileName: string }) {
  const [downloaded, setDownloaded] = useState(false);

  if (downloaded) {
    return (
      <span className="inline-flex h-9 items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-3 text-sm font-semibold whitespace-nowrap text-success">
        <CheckIcon className="size-4" />
        Downloaded
      </span>
    );
  }

  return (
    <a
      href={`/api/files/${fileId}/download`}
      download
      aria-label={`Download ${fileName}. It will be deleted from FastFile afterwards.`}
      // Swap the link out only after the browser has started the download.
      onClick={() => setTimeout(() => setDownloaded(true), 300)}
      className={buttonClasses({ size: "sm" })}
    >
      <DownloadIcon className="size-4" />
      Download
    </a>
  );
}
