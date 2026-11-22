import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/current-user";
import { getMaxUploadBytes } from "@/lib/files/repository";
import { PageHeader } from "@/components/layout/PageHeader";
import { SendFileForm } from "@/components/send/SendFileForm";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

export const metadata: Metadata = { title: "Send a file" };

export default function SendPage() {
  return (
    <>
      <PageHeader
        title="Send a file"
        description="Choose who gets it, drop in your file and hit send."
      />
      <Suspense fallback={<SendFormSkeleton />}>
        <SendSection />
      </Suspense>
    </>
  );
}

async function SendSection() {
  await requireUser();
  return <SendFileForm maxBytes={getMaxUploadBytes()} />;
}

function SendFormSkeleton() {
  return (
    <Card className="mx-auto max-w-2xl space-y-6 p-5 sm:p-8">
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-52 w-full rounded-2xl" />
      <Skeleton className="h-11 w-full" />
    </Card>
  );
}
