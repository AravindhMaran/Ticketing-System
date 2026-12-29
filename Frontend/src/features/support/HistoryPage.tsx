import { useState } from "react";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { Table, TableMessage, Td } from "../../components/ui/Table";
import { formatUtcTimestamp } from "../../lib/formatDate";
import { Person, TicketDrawer, TicketLink } from "../tickets/TicketDrawer";
import { useSupportTickets } from "./useSupportTickets";

export function HistoryPage() {
  const { data, isLoading, isError } = useSupportTickets();
  const [openTicketId, setOpenTicketId] = useState<number | null>(null);

  const tickets = data?.resolved_tickets ?? [];
  const openTicket = tickets.find((t) => t.ticket_id === openTicketId);

  return (
    <>
      <PageHeader title="Resolved tickets" />

      {isLoading ? (
        <TableMessage title="Loading resolved tickets..." />
      ) : isError && !data ? (
        <TableMessage title="Resolved tickets could not be loaded">
          Refresh the page to try again.
        </TableMessage>
      ) : tickets.length === 0 ? (
        <TableMessage title="No resolved tickets yet">
          Tickets you resolve are listed here.
        </TableMessage>
      ) : (
        <Table headings={["Ticket", "Raised by", "Deadline", "Resolved"]}>
          {tickets.map((ticket) => (
            <tr key={ticket.ticket_id}>
              <Td className="w-1/2">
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
                <StatusBadge status={ticket.sla_status} />
              </Td>
              <Td className="whitespace-nowrap text-muted">
                {formatUtcTimestamp(ticket.resolved_at)}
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
              {openTicket.sla_status === "OVERDUE" && (
                <StatusBadge status="OVERDUE" />
              )}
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
            { label: "Raised", value: formatUtcTimestamp(openTicket.created_at) },
            {
              label: "Assigned",
              value: formatUtcTimestamp(openTicket.assigned_at),
            },
            { label: "Due", value: formatUtcTimestamp(openTicket.due_at) },
            {
              label: "Resolved",
              value: formatUtcTimestamp(openTicket.resolved_at),
            },
          ]}
          texts={[
            { label: "Resolution comment", value: openTicket.resolution_comment },
            { label: "Overdue reason", value: openTicket.overdue_reason },
            { label: "Description", value: openTicket.description },
          ]}
          hasImage={openTicket.has_image}
          onClose={() => setOpenTicketId(null)}
        />
      )}
    </>
  );
}
