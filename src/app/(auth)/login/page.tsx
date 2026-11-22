import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { Card } from "@/components/ui/Card";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <Card glow className="p-6 sm:p-8">
      <div className="mb-6 space-y-1.5">
        <h1 className="font-display text-2xl font-semibold tracking-wide">Welcome back</h1>
        <p className="text-sm text-muted">Sign in to see the files waiting for you.</p>
      </div>
      <AuthForm mode="login" />
    </Card>
  );
}
