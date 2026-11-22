import { ButtonLink } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo />
      <p className="font-display text-7xl font-extrabold text-neon-gradient animate-gradient sm:text-8xl">404</p>
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">This page got lost in transfer</h1>
        <p className="text-sm text-muted">The link may be broken or the page may have moved.</p>
      </div>
      <ButtonLink href="/">Back to home</ButtonLink>
    </main>
  );
}
