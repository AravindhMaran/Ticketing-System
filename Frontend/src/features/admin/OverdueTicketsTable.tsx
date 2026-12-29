import { Fragment, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../lib/apiClient";
import { formatUtcTimestamp } from "../../lib/formatDate";
import type { OverdueTicket } from "../../types/ticket.types";

export function OverdueTicketsTable() {
  const [openReasonId, setOpenReasonId] = useState<number | null>(null);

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

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-gray-900">Overdue Tickets</h2>
      <p className="text-sm text-gray-500">
        Tickets that passed their deadline, and the reason given by Support.
      </p>

      <div className="mt-6 overflow-x-auto">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-gray-500">
            Loading overdue tickets...
          </p>
        ) : isError ? (
          <p className="py-8 text-center text-sm text-red-700">
            Could not load overdue tickets. Please refresh the page.
          </p>
        ) : tickets.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            No overdue tickets.
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
              <tr>
                <th className="pb-3 pr-4">ID</th>
                <th className="pb-3 pr-4">Subject</th>
                <th className="pb-3 pr-4">Raised By</th>
                <th className="pb-3 pr-4">Support Person</th>
                <th className="pb-3 pr-4">Due At</th>
                <th className="pb-3 pr-4">Status</th>
                <th className="pb-3 text-right">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {tickets.map((ticket) => {
                const isReasonOpen = openReasonId === ticket.ticket_id;
                return (
                  <Fragment key={ticket.ticket_id}>
                    <tr>
                      <td className="py-3 pr-4 font-mono text-xs font-semibold text-gray-600">
                        #{ticket.ticket_id}
                      </td>
                      <td className="py-3 pr-4 [overflow-wrap:anywhere]">
                        <p className="font-medium text-gray-900">
                          {ticket.subject}
                        </p>
                        <p className="text-xs text-gray-500">
                          {ticket.category_name}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="text-gray-900">{ticket.employee_name}</p>
                        <p className="text-xs text-gray-500">
                          {ticket.employee_email}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="text-gray-900">
                          {ticket.support_name ?? "—"}
                        </p>
                        <p className="text-xs text-gray-500">
                          {ticket.support_email}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-xs text-gray-600">
                        {formatUtcTimestamp(ticket.due_at)}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            ticket.status === "RESOLVED"
                              ? "bg-green-100 text-green-800"
                              : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {ticket.status}
                        </span>
                      </td>
                      <td className="py-3 text-right text-xs">
                        {ticket.overdue_reason ? (
                          <button
                            type="button"
                            onClick={() =>
                              setOpenReasonId(
                                isReasonOpen ? null : ticket.ticket_id
                              )
                            }
                            aria-expanded={isReasonOpen}
                            className="font-medium text-blue-600 hover:underline"
                          >
                            {isReasonOpen ? "Hide" : "View"}
                          </button>
                        ) : (
                          <span className="text-gray-500">
                            {ticket.needs_overdue_reason
                              ? "Waiting for reason"
                              : "Not given"}
                          </span>
                        )}
                      </td>
                    </tr>
                    {isReasonOpen && (
                      <tr>
                        <td colSpan={7} className="pb-4">
                          <p className="whitespace-pre-line rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700 [overflow-wrap:anywhere]">
                            {ticket.overdue_reason}
                          </p>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
