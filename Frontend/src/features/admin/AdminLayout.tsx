import { Outlet } from "react-router";
import { AppShell } from "../../components/AppShell";

const TABS = [
  { to: "/admin", label: "Users" },
  { to: "/admin/overdue", label: "Overdue tickets" },
];

export function AdminLayout() {
  return (
    <AppShell tabs={TABS}>
      <Outlet />
    </AppShell>
  );
}
