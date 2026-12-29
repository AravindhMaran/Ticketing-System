import type { AccountStatus } from "../../types/auth.types";
import type { SlaStatus, TicketStatus } from "../../types/ticket.types";

const STATUS: Record<
  AccountStatus | TicketStatus | SlaStatus,
  { label: string; className: string }
> = {
  PENDING: { label: "Pending", className: "bg-marigold-50 text-marigold-800" },
  ASSIGNED: { label: "Assigned", className: "bg-petrol-50 text-petrol-700" },
  RESOLVED: { label: "Resolved", className: "bg-leaf-50 text-leaf-800" },
  ON_TIME: { label: "On time", className: "bg-leaf-50 text-leaf-800" },
  OVERDUE: { label: "Overdue", className: "bg-brick-50 text-brick-700" },
  APPROVED: { label: "Approved", className: "bg-leaf-50 text-leaf-800" },
  REJECTED: { label: "Rejected", className: "bg-brick-50 text-brick-700" },
  DELETED: { label: "Deleted", className: "bg-mist text-muted" },
};

export function StatusBadge({ status }: { status: keyof typeof STATUS }) {
  const { label, className } = STATUS[status];
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-sm font-medium whitespace-nowrap ${className}`}
    >
      {label}
    </span>
  );
}
