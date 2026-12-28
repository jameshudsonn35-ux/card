import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { StaffLoginForm } from "@/components/auth-forms";
import { getSessionUser, isStaffRole } from "@/lib/auth";

export const metadata: Metadata = { title: "Support portal" };

export default async function SupportLoginPage() {
  const user = await getSessionUser();
  if (user && isStaffRole(user.role)) redirect("/admin");
  return (
    <AuthShell portal="Support portal" title="Support sign in" subtitle="Customer support staff access only.">
      <StaffLoginForm portal="Support" />
    </AuthShell>
  );
}
