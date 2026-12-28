import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { StaffLoginForm } from "@/components/auth-forms";
import { getSessionUser, isStaffRole } from "@/lib/auth";

export const metadata: Metadata = { title: "Staff portal" };

export default async function AdminLoginPage() {
  const user = await getSessionUser();
  if (user && isStaffRole(user.role)) redirect("/admin");
  return (
    <AuthShell portal="Staff portal" title="Staff sign in" subtitle="Administration, finance, verification and support access.">
      <StaffLoginForm portal="CardNova HQ" />
    </AuthShell>
  );
}
