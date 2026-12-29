import { useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { PageHeader } from "../../components/ui/PageHeader";
import { TableMessage } from "../../components/ui/Table";
import {
  formatTimeFromNow,
  formatUtcTimestamp,
  isPast,
} from "../../lib/formatDate";
import type { SupportTicket } from "../../types/ticket.types";
import { TicketImage } from "../tickets/TicketDrawer";
import { ResolveDialog } from "./ResolveDialog";
import { useSupportTickets } from "./useSupportTickets";

export function ActiveTicketPage() {
  const { data, isLoading, isError } = useSupportTickets();
  const [message, setMessage] = useState<string | null>(null);
  const [resolveTarget, setResolveTarget] = useState<SupportTicket | null>(
    null
  );

  const ticket = data?.active_ticket;

  return (
    <>
      <PageHeader title="Active ticket">
        {ticket && (
          <Button
            onClick={() => {
              setMessage(null);
              setResolveTarget(ticket);
            }}
          >
            Mark resolved
          </Button>
        )}
      </PageHeader>

      {message && (
        <div className="mb-6">
          <Notice tone="success">{message}</Notice>
        </div>
      )}

      {isLoading ? (
        <TableMessage title="Loading your ticket..." />
      ) : isError && !data ? (
        <TableMessage title="Your ticket could not be loaded">
          Refresh the page to try again.
        </TableMessage>
      ) : ticket ? (
        <ActiveTicket ticket={ticket} />
      ) : (
        <TableMessage title="You're free">
          The next ticket will be assigned to you automatically.
        </TableMessage>
      )}

      {resolveTarget && (
        <ResolveDialog
          ticket={resolveTarget}
          onClose={() => setResolveTarget(null)}
          onResolved={(result) => {
            setResolveTarget(null);
            const next = result.next_assigned_ticket;
            setMessage(
              `Ticket #${result.resolved_ticket.ticket_id} resolved. ` +
                (next
                  ? `Ticket #${next.ticket_id} is now assigned to you.`
                  : "No tickets are waiting.")
            );
          }}
        />
      )}
    </>
  );
}

/** Drawn like a paper ticket: the deadline is on the stub, the job beside it. */
function ActiveTicket({ ticket }: { ticket: SupportTicket }) {
  const now = useNow();
  const isLate =
    ticket.sla_status === "OVERDUE" ||
    (ticket.due_at !== null && isPast(ticket.due_at, now));

  return (
    <article className="flex min-h-80 overflow-hidden rounded-lg border border-line bg-white">
      <div
        className={`flex w-64 shrink-0 flex-col p-7 text-white ${
          isLate ? "bg-brick-600" : "bg-petrol-600"
        }`}
      >
        <p className="text-sm font-semibold">{isLate ? "Overdue by" : "Due in"}</p>
        <p className="mt-1 text-3xl leading-tight font-bold">
          {ticket.due_at ? formatTimeFromNow(ticket.due_at, now) : "—"}
        </p>
        <p className="mt-2 text-sm">{formatUtcTimestamp(ticket.due_at)}</p>
        <p className="mt-auto pt-8 text-2xl font-bold">
          #{ticket.ticket_id}
        </p>
        <p className="text-sm">{ticket.category_name}</p>
      </div>

      {/* Tear line between the stub and the ticket */}
      <div aria-hidden="true" className="relative w-0">
        <div className="absolute -top-3 -left-3 size-6 rounded-full border border-line bg-mist" />
        <div className="absolute inset-y-5 border-l-2 border-dashed border-line" />
        <div className="absolute -bottom-3 -left-3 size-6 rounded-full border border-line bg-mist" />
      </div>

      <div className="min-w-0 flex-1 p-8">
        <h2 className="text-2xl leading-snug font-bold wrap-anywhere">
          {ticket.subject}
        </h2>
        <p className="mt-2 text-sm text-muted wrap-anywhere">
          Raised by{" "}
          <span className="font-semibold text-ink">{ticket.employee_name}</span>{" "}
          ({ticket.employee_email}) on {formatUtcTimestamp(ticket.created_at)}.
          Assigned to you on {formatUtcTimestamp(ticket.assigned_at)}.
        </p>
        <p className="mt-6 max-w-[70ch] leading-relaxed whitespace-pre-line wrap-anywhere">
          {ticket.description}
        </p>
        {ticket.has_image && (
          <div className="mt-6">
            <TicketImage ticketId={ticket.ticket_id} />
          </div>
        )}
        {ticket.overdue_reason && (
          <section className="mt-6 border-t border-line pt-5">
            <h3 className="text-sm font-semibold">Your overdue reason</h3>
            <p className="mt-1.5 max-w-[80ch] text-sm leading-relaxed whitespace-pre-line wrap-anywhere">
              {ticket.overdue_reason}
            </p>
          </section>
        )}
      </div>
    </article>
  );
}

/** The current time, updated often enough to keep the countdown right. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
