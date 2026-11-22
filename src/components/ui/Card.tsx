import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type CardProps = ComponentProps<"div"> & { glow?: boolean };

export function Card({ glow = false, className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-surface/80 backdrop-blur-sm",
        glow ? "shadow-card-glow" : "shadow-card",
        className,
      )}
      {...props}
    />
  );
}
