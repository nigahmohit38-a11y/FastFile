import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { Card } from "@/components/ui/Card";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <Card glow className="p-6 sm:p-8">
      <div className="mb-6 space-y-1.5">
        <h1 className="font-display text-2xl font-semibold tracking-wide">Create your account</h1>
        <p className="text-sm text-muted">Takes ten seconds. Then start sending files.</p>
      </div>
      <AuthForm mode="signup" />
    </Card>
  );
}
