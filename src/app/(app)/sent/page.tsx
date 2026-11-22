import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/current-user";
import { listSentFiles } from "@/lib/files/repository";
import { FileList, FileListSkeleton } from "@/components/files/FileList";
import { PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { OutboxIcon, SendIcon } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Sent" };

export default function SentPage() {
  return (
    <>
      <PageHeader title="Sent" description="Everything you've sent to other users." />
      <Suspense fallback={<FileListSkeleton />}>
        <SentFiles />
      </Suspense>
    </>
  );
}

async function SentFiles() {
  const user = await requireUser();
  const files = await listSentFiles(user.id);

  if (files.length === 0) {
    return (
      <EmptyState
        icon={<OutboxIcon />}
        title="You haven't sent anything"
        description="Pick a user, drop in a file and it lands in their inbox."
        action={
          <ButtonLink href="/send">
            <SendIcon className="size-4" />
            Send your first file
          </ButtonLink>
        }
      />
    );
  }
  return <FileList files={files} direction="sent" />;
}
