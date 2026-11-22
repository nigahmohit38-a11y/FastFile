import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export const fieldClasses =
  "h-11 w-full rounded-xl border border-line bg-night/70 px-3.5 text-sm text-ink placeholder:text-muted/70 transition focus:border-primary focus:shadow-glow focus:outline-none disabled:opacity-50";

type InputProps = ComponentProps<"input"> & {
  label: string;
  hint?: ReactNode;
};

export function Input({ label, hint, id, className, ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={inputId}
        aria-describedby={hintId}
        className={cn(fieldClasses, className)}
        {...props}
      />
      {hint && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
