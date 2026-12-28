import { AdminShell } from "@/components/admin-shell";
import { requireStaff, permissionsForRole } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  return (
    <AdminShell user={{ fullName: user.fullName, role: user.role, perms: permissionsForRole(user.role) }}>
      {children}
    </AdminShell>
  );
}
