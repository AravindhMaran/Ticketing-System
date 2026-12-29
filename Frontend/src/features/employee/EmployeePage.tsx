import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "../../components/AppShell";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { Table, TableMessage, Td } from "../../components/ui/Table";
import { apiClient } from "../../lib/apiClient";
import { formatUtcTimestamp } from "../../lib/formatDate";
import type { EmployeeTicket } from "../../types/ticket.types";
import { Person, TicketDrawer, TicketLink } from "../tickets/TicketDrawer";
import { RaiseTicketDialog } from "./RaiseTicketDialog";

export function EmployeePage() {
  const [isRaising, setIsRaising] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [openTicketId, setOpenTicketId] = useState<number | null>(null);

  const {
    data: tickets = [],
    isLoading,
    isError,
  } = useQuery<EmployeeTicket[]>({
    queryKey: ["myTickets"],
    queryFn: () => apiClient.get<EmployeeTicket[]>("/tickets/my"),
  });

  // Looked up by ID so an open panel shows the latest status
  const openTicket = tickets.find((t) => t.ticket_id === openTicketId);

  const handleCreated = (ticket: EmployeeTicket) => {
    setIsRaising(false);
    setMessage(
      ticket.assignee_name
        ? `Ticket #${ticket.ticket_id} raised and assigned to ${ticket.assignee_name}.`
        : `Ticket #${ticket.ticket_id} raised. It will be assigned when a support person is free.`
    );
  };

  return (
    <AppShell>
      <PageHeader title="My tickets">
        <Button
          onClick={() => {
            setMessage(null);
            setIsRaising(true);
          }}
        >
          Raise a ticket
        </Button>
      </PageHeader>

      {message && (
        <div className="mb-6">
          <Notice tone="success">{message}</Notice>
        </div>
      )}

      {isLoading ? (
        <TableMessage title="Loading your tickets..." />
      ) : isError ? (
        <TableMessage title="Your tickets could not be loaded">
          Refresh the page to try again.
        </TableMessage>
      ) : tickets.length === 0 ? (
        <TableMessage title="You haven't raised any tickets">
          When something isn't working, raise a ticket and track it here.
        </TableMessage>
      ) : (
        <Table headings={["Ticket", "Status", "Support person", "Raised"]}>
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
                <StatusBadge status={ticket.status} />
              </Td>
              <Td>
                {ticket.assignee_name ? (
                  <Person
                    name={ticket.assignee_name}
                    email={ticket.assignee_email}
                  />
                ) : (
                  <span className="text-muted">Not assigned yet</span>
                )}
              </Td>
              <Td className="whitespace-nowrap text-muted">
                {formatUtcTimestamp(ticket.created_at)}
              </Td>
            </tr>
          ))}
        </Table>
      )}

      {isRaising && (
        <RaiseTicketDialog
          onClose={() => setIsRaising(false)}
          onCreated={handleCreated}
        />
      )}

      {openTicket && (
        <TicketDrawer
          ticketId={openTicket.ticket_id}
          subject={openTicket.subject}
          badges={<StatusBadge status={openTicket.status} />}
          facts={[
            { label: "Category", value: openTicket.category_name },
            {
              label: "Support person",
              value: openTicket.assignee_name && (
                <Person
                  name={openTicket.assignee_name}
                  email={openTicket.assignee_email}
                />
              ),
            },
            { label: "Raised", value: formatUtcTimestamp(openTicket.created_at) },
            {
              label: "Assigned",
              value:
                openTicket.assigned_at &&
                formatUtcTimestamp(openTicket.assigned_at),
            },
            {
              label: "Resolved",
              value:
                openTicket.resolved_at &&
                formatUtcTimestamp(openTicket.resolved_at),
            },
          ]}
          texts={[
            { label: "Resolution comment", value: openTicket.resolution_comment },
            { label: "Description", value: openTicket.description },
          ]}
          hasImage={openTicket.has_image}
          onClose={() => setOpenTicketId(null)}
        />
      )}
    </AppShell>
  );
}
