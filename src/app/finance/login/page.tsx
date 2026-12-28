import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { StaffLoginForm } from "@/components/auth-forms";
import { getSessionUser, isStaffRole } from "@/lib/auth";

export const metadata: Metadata = { title: "Finance portal" };

export default async function FinanceLoginPage() {
  const user = await getSessionUser();
  if (user && isStaffRole(user.role)) redirect("/admin");
  return (
    <AuthShell portal="Finance portal" title="Finance sign in" subtitle="Finance and treasury staff access only.">
      <StaffLoginForm portal="Finance" />
    </AuthShell>
  );
}
