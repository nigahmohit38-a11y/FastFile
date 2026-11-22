import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/current-user";
import { listReceivedFiles } from "@/lib/files/repository";
import { FileList, FileListSkeleton } from "@/components/files/FileList";
import { PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { InboxIcon, SendIcon } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Inbox" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Inbox"
        description="Files other people have sent you. Each one is deleted from FastFile once you download it."
        action={
          <ButtonLink href="/send">
            <SendIcon className="size-4" />
            Send a file
          </ButtonLink>
        }
      />
      <Suspense fallback={<FileListSkeleton />}>
        <ReceivedFiles />
      </Suspense>
    </>
  );
}

async function ReceivedFiles() {
  const user = await requireUser();
  const files = await listReceivedFiles(user.id);

  if (files.length === 0) {
    return (
      <EmptyState
        icon={<InboxIcon />}
        title="Nothing here yet"
        description="When someone sends you a file it shows up here, ready to download."
      />
    );
  }
  return <FileList files={files} direction="received" />;
}
