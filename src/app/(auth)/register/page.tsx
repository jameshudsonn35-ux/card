import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { RegisterForm } from "@/components/auth-forms";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/db";
import { countries } from "@/db/schema";
import { asc, eq } from "drizzle-orm";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const user = await getSessionUser();
  if (user) redirect(sp.next?.startsWith("/") ? sp.next : "/dashboard");
  const rows = await db.select().from(countries).where(eq(countries.active, true)).orderBy(asc(countries.sortOrder));
  return (
    <AuthShell title="Create your account" subtitle="Start trading gift cards in under two minutes." topSpacing>
      <RegisterForm
        referral={sp.ref}
        countries={rows.map((c) => ({ id: c.id, name: c.name, iso2: c.iso2, callingCode: c.callingCode, currency: c.defaultCurrency }))}
      />
      <p className="mt-6 text-center text-sm text-ink-muted">
        Already have an account? <a href="/login" className="font-semibold text-ink underline underline-offset-4">Sign in</a>
      </p>
    </AuthShell>
  );
}
