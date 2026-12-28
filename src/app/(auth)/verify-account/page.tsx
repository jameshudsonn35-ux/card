import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { VerifyEmailForm } from "@/components/auth-forms";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Verify your account" };

export default async function VerifyAccountPage() {
  const user = await requireUser("/verify-account");
  if (user.emailVerifiedAt) redirect("/dashboard");
  return (
    <AuthShell title="Verify your email" subtitle="One quick step to secure your account.">
      <VerifyEmailForm email={user.email ?? ""} />
    </AuthShell>
  );
}
