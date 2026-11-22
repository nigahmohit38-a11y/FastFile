import Link from "next/link";
import { cn } from "@/lib/cn";
import { BoltIcon } from "./icons";

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2 rounded-lg font-display text-lg font-extrabold tracking-wide", className)}
    >
      <span className="flex size-8 items-center justify-center rounded-lg border border-primary/50 bg-primary/10 text-primary shadow-glow">
        <BoltIcon className="size-4.5" />
      </span>
      <span className="text-neon-gradient animate-gradient">FastFile</span>
    </Link>
  );
}
