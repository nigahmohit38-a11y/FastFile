import { categoryForMime, type FileCategory } from "@/lib/files/allowed-types";
import { cn } from "@/lib/cn";
import { ArchiveIcon, AudioIcon, FileIcon, ImageIcon, VideoIcon } from "@/components/ui/icons";

const STYLES: Record<FileCategory, { icon: typeof FileIcon; className: string }> = {
  image: { icon: ImageIcon, className: "border-accent/40 bg-accent/10 text-accent" },
  video: { icon: VideoIcon, className: "border-primary/40 bg-primary/10 text-primary" },
  audio: { icon: AudioIcon, className: "border-success/40 bg-success/10 text-success" },
  document: { icon: FileIcon, className: "border-primary/40 bg-primary/10 text-primary" },
  archive: { icon: ArchiveIcon, className: "border-accent/40 bg-accent/10 text-accent" },
};

export function FileTypeIcon({ contentType, className }: { contentType: string; className?: string }) {
  const { icon: Icon, className: tone } = STYLES[categoryForMime(contentType)];
  return (
    <span
      className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl border text-xl", tone, className)}
    >
      <Icon />
    </span>
  );
}
