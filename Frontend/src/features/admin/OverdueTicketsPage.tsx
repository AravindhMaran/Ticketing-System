import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { Table, TableMessage, Td } from "../../components/ui/Table";
import { apiClient } from "../../lib/apiClient";
import { formatUtcTimestamp } from "../../lib/formatDate";
import type { OverdueTicket } from "../../types/ticket.types";
import { Person, TicketDrawer, TicketLink } from "../tickets/TicketDrawer";

function reasonStatus(ticket: OverdueTicket): string {
  if (ticket.overdue_reason) return "Given";
  return ticket.needs_overdue_reason ? "Waiting for reason" : "Not given";
}

export function OverdueTicketsPage() {
  const [openTicketId, setOpenTicketId] = useState<number | null>(null);

  const {
    data: tickets = [],
    isLoading,
    isError,
  } = useQuery<OverdueTicket[]>({
    queryKey: ["overdueTickets"],
    queryFn: () => apiClient.get<OverdueTicket[]>("/tickets/overdue"),
    // Tickets appear here before the Admin is notified, so check regularly
    refetchInterval: 30_000,
  });

  const openTicket = tickets.find((t) => t.ticket_id === openTicketId);

  return (
    <>
      <PageHeader title="Overdue tickets" />

      {isLoading ? (
        <TableMessage title="Loading overdue tickets..." />
      ) : isError && tickets.length === 0 ? (
        <TableMessage title="Overdue tickets could not be loaded">
          Refresh the page to try again.
        </TableMessage>
      ) : tickets.length === 0 ? (
        <TableMessage title="No overdue tickets">
          Tickets that pass their deadline are listed here.
        </TableMessage>
      ) : (
        <Table
          headings={[
            "Ticket",
            "Raised by",
            "Support person",
            "Due",
            "Status",
            "Reason",
          ]}
        >
          {tickets.map((ticket) => (
            <tr key={ticket.ticket_id}>
              <Td>
                <TicketLink
                  ticketId={ticket.ticket_id}
                  subject={ticket.subject}
                  category={ticket.category_name}
                  onOpen={() => setOpenTicketId(ticket.ticket_id)}
                />
              </Td>
              <Td>
                <Person
                  name={ticket.employee_name}
                  email={ticket.employee_email}
                />
              </Td>
              <Td>
                <Person
                  name={ticket.support_name ?? "—"}
                  email={ticket.support_email}
                />
              </Td>
              <Td className="whitespace-nowrap text-muted">
                {formatUtcTimestamp(ticket.due_at)}
              </Td>
              <Td>
                <StatusBadge status={ticket.status} />
              </Td>
              <Td className="whitespace-nowrap">
                {ticket.overdue_reason ? (
                  <button
                    type="button"
                    onClick={() => setOpenTicketId(ticket.ticket_id)}
                    className="font-semibold text-petrol-600 hover:text-petrol-900 hover:underline"
                  >
                    Read reason
                  </button>
                ) : (
                  <span className="text-muted">{reasonStatus(ticket)}</span>
                )}
              </Td>
            </tr>
          ))}
        </Table>
      )}

      {openTicket && (
        <TicketDrawer
          ticketId={openTicket.ticket_id}
          subject={openTicket.subject}
          badges={
            <>
              <StatusBadge status={openTicket.status} />
              <StatusBadge status="OVERDUE" />
            </>
          }
          facts={[
            { label: "Category", value: openTicket.category_name },
            {
              label: "Raised by",
              value: (
                <Person
                  name={openTicket.employee_name}
                  email={openTicket.employee_email}
                />
              ),
            },
            {
              label: "Support person",
              value: openTicket.support_name && (
                <Person
                  name={openTicket.support_name}
                  email={openTicket.support_email}
                />
              ),
            },
            { label: "Due", value: formatUtcTimestamp(openTicket.due_at) },
          ]}
          texts={[
            {
              label: "Overdue reason",
              value: openTicket.overdue_reason ?? reasonStatus(openTicket),
            },
          ]}
          onClose={() => setOpenTicketId(null)}
        />
      )}
    </>
  );
}
