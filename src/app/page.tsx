import { Suspense, type ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Logo } from "@/components/ui/Logo";
import { Skeleton } from "@/components/ui/Skeleton";
import { DownloadIcon, SearchIcon, UploadIcon } from "@/components/ui/icons";

const STEPS: { icon: ReactNode; title: string; text: string }[] = [
  {
    icon: <SearchIcon />,
    title: "Find a user",
    text: "Search anyone with a FastFile account by name or email.",
  },
  {
    icon: <UploadIcon />,
    title: "Drop your file",
    text: "Images, videos, PDFs, Office docs, audio or archives — 50 MB and up.",
  },
  {
    icon: <DownloadIcon />,
    title: "They download it",
    text: "It waits in their inbox, then is deleted from FastFile once they download it.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6">
        <Logo />
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <section className="mx-auto max-w-3xl text-center">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <span className="size-1.5 animate-pulse-glow rounded-full bg-primary shadow-glow" />
            Big files, zero fuss
          </p>
          <h1 className="font-display text-4xl leading-tight font-extrabold tracking-wide sm:text-6xl">
            Send big files <span className="text-neon-gradient animate-gradient">at light speed</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-muted sm:text-lg">
            FastFile lets you pick any registered user and send them videos, images and documents
            straight to their inbox.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Suspense fallback={<Skeleton className="mx-auto h-12 w-full max-w-80 sm:mx-0" />}>
              <HeroActions />
            </Suspense>
          </div>
        </section>

        <section aria-label="How it works" className="mt-16 grid gap-4 sm:mt-20 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <Card key={step.title} className="p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="flex size-11 items-center justify-center rounded-xl border border-primary/40 bg-primary/10 text-xl text-primary">
                  {step.icon}
                </span>
                <span className="font-display text-sm text-muted">0{index + 1}</span>
              </div>
              <h2 className="font-semibold">{step.title}</h2>
              <p className="mt-1 text-sm text-muted">{step.text}</p>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}

/** Reads the session, so it streams in after the static page shell. */
async function HeroActions() {
  const user = await getCurrentUser();

  if (user) {
    return (
      <>
        <ButtonLink href="/dashboard" size="lg">
          Open my inbox
        </ButtonLink>
        <ButtonLink href="/send" size="lg" variant="secondary">
          Send a file
        </ButtonLink>
      </>
    );
  }

  return (
    <>
      <ButtonLink href="/signup" size="lg">
        Get started — it’s free
      </ButtonLink>
      <ButtonLink href="/login" size="lg" variant="secondary">
        Sign in
      </ButtonLink>
    </>
  );
}
