"use client";

import { useId, useState, type DragEvent } from "react";
import { ACCEPT_ATTRIBUTE, getFileTypeInfo } from "@/lib/files/allowed-types";
import { cn } from "@/lib/cn";
import { formatBytes } from "@/lib/format";
import { FileTypeIcon } from "@/components/files/FileTypeIcon";
import { CloseIcon, UploadIcon } from "@/components/ui/icons";

export function FileDropzone({
  file,
  onChange,
  onReject,
  maxBytes,
  disabled = false,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  onReject: (message: string) => void;
  maxBytes: number;
  disabled?: boolean;
}) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);

  function accept(candidate: File | undefined) {
    if (!candidate) return;
    if (!getFileTypeInfo(candidate.name)) {
      onReject("That file type isn't supported. Try an image, video, audio, document or archive.");
      return;
    }
    if (candidate.size === 0) {
      onReject("That file is empty.");
      return;
    }
    if (candidate.size > maxBytes) {
      onReject(`That file is ${formatBytes(candidate.size)}. The limit is ${formatBytes(maxBytes)}.`);
      return;
    }
    onChange(candidate);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    if (!disabled) accept(event.dataTransfer.files[0]);
  }

  if (file) {
    const typeInfo = getFileTypeInfo(file.name);
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">File</span>
        <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-night/60 p-4">
          <FileTypeIcon contentType={typeInfo?.mime ?? ""} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium" title={file.name}>
              {file.name}
            </p>
            <p className="text-xs text-muted">{formatBytes(file.size)}</p>
          </div>
          <button
            type="button"
            onClick={() => onChange(null)}
            disabled={disabled}
            aria-label={`Remove ${file.name}`}
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted transition hover:bg-surface-raised hover:text-ink disabled:opacity-40"
          >
            <CloseIcon className="size-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium" id={`${inputId}-label`}>
        File
      </span>
      <label
        htmlFor={inputId}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "group flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition sm:py-14",
          "has-[input:focus-visible]:border-primary has-[input:focus-visible]:shadow-glow",
          dragging
            ? "border-primary bg-primary/10 shadow-glow"
            : "border-line bg-night/40 hover:border-primary/60 hover:bg-primary/5",
          disabled && "pointer-events-none opacity-50",
        )}
      >
        <span className="flex size-14 items-center justify-center rounded-2xl border border-primary/40 bg-primary/10 text-2xl text-primary transition group-hover:shadow-glow">
          <UploadIcon />
        </span>
        <span className="space-y-1">
          <span className="block font-medium">
            <span className="text-primary">Choose a file</span> or drag it here
          </span>
          <span className="block text-xs text-muted">
            Images, video, audio, PDFs, Office docs, text or archives · up to {formatBytes(maxBytes)}
          </span>
        </span>
        <input
          id={inputId}
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          disabled={disabled}
          aria-labelledby={`${inputId}-label`}
          className="sr-only"
          onChange={(event) => {
            accept(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>
    </div>
  );
}
