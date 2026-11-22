import { requireUser } from "@/lib/auth/current-user";
import { Skeleton } from "@/components/ui/Skeleton";
import { LogoutButton } from "./LogoutButton";

/** Reads the session, so render it inside <Suspense>. */
export async function UserMenu() {
  const user = await requireUser();
  const initial = user.name.charAt(0).toUpperCase();

  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-accent/50 bg-accent/10 font-display text-sm font-semibold text-accent shadow-glow-accent"
        >
          {initial}
        </span>
        <div className="hidden min-w-0 leading-tight sm:block">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
        </div>
      </div>
      <LogoutButton />
    </div>
  );
}

export function UserMenuSkeleton() {
  return (
    <div className="flex items-center gap-3">
      <Skeleton className="size-9 rounded-full" />
      <Skeleton className="hidden h-8 w-28 sm:block" />
    </div>
  );
}
