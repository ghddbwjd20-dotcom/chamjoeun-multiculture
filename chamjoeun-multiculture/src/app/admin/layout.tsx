import { requireAdmin } from "@/lib/auth";
import { AdminShell } from "@/components/admin-shell";
import "./admin.css";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAdmin();
  return <AdminShell name={user.name}>{children}</AdminShell>;
}
