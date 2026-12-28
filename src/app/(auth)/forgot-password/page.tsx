import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { ForgotPasswordForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Reset your password" subtitle="We'll email you a secure reset code.">
      <ForgotPasswordForm />
      <p className="mt-6 text-center text-sm text-ink-muted">
        Remembered it? <a href="/login" className="font-semibold text-ink underline underline-offset-4">Back to sign in</a>
      </p>
    </AuthShell>
  );
}
