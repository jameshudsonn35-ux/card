import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/components/auth-forms";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const user = await getSessionUser();
  if (user) redirect(sp.next?.startsWith("/") ? sp.next : "/dashboard");
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your CardNova account.">
      <LoginForm next={sp.next} />
      <p className="mt-6 text-center text-sm text-ink-muted">
        New here? <a href={`/register${sp.next ? `?next=${encodeURIComponent(sp.next)}` : ""}`} className="font-semibold text-ink underline underline-offset-4">Create an account</a>
      </p>
    </AuthShell>
  );
}
