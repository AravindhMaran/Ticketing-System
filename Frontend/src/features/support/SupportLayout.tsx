import { Outlet } from "react-router";
import { AppShell } from "../../components/AppShell";
import { OverdueReasonDialog } from "./OverdueReasonDialog";
import { useSupportTickets } from "./useSupportTickets";

const TABS = [
  { to: "/support", label: "Active ticket" },
  { to: "/support/history", label: "Resolved tickets" },
];

export function SupportLayout() {
  const { data } = useSupportTickets();
  const activeTicket = data?.active_ticket;

  return (
    <AppShell tabs={TABS}>
      <Outlet />
      {/* Here rather than on one tab, so it blocks every Support screen */}
      {activeTicket?.needs_overdue_reason && (
        <OverdueReasonDialog key={activeTicket.ticket_id} ticket={activeTicket} />
      )}
    </AppShell>
  );
}
