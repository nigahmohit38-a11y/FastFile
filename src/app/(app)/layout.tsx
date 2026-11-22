import { Suspense } from "react";
import { DesktopNav, MobileTabBar } from "@/components/layout/NavLinks";
import { UserMenu, UserMenuSkeleton } from "@/components/layout/UserMenu";
import { Logo } from "@/components/ui/Logo";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-night/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo href="/dashboard" />
          <DesktopNav />
          <Suspense fallback={<UserMenuSkeleton />}>
            <UserMenu />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-6 sm:pt-10 md:pb-12">
        {children}
      </main>

      <MobileTabBar />
    </div>
  );
}
