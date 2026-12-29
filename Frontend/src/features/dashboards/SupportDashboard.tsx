import { Fragment, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Navbar } from "../../components/Navbar";
import { ApiError, apiClient } from "../../lib/apiClient";
import { formatUtcTimestamp } from "../../lib/formatDate";
import type { User } from "../../types/auth.types";
import type {
  ResolveTicketResponse,
  SlaStatus,
  SupportAssignedTicketsResponse,
  SupportTicket,
} from "../../types/ticket.types";
import { OverdueReasonModal } from "./OverdueReasonModal";

const SLA_BADGE_STYLES: Record<SlaStatus, string> = {
  ON_TIME: "bg-emerald-100 text-emerald-800 border-emerald-200",
  OVERDUE: "bg-red-100 text-red-800 border-red-200",
};

const MAX_COMMENT_LENGTH = 2000;

export function SupportDashboard() {
  const queryClient = useQueryClient();
  const [banner, setBanner] = useState<{
    text: string;
  } | null>(null);

  // Ticket being resolved in the popup, and the comment typed for it
  const [resolveTarget, setResolveTarget] = useState<SupportTicket | null>(
    null
  );
  const [comment, setComment] = useState("");
  // Resolved ticket whose comment is open in the history table
  const [openCommentId, setOpenCommentId] = useState<number | null>(null);

  const { data: user } = useQuery<User>({
    queryKey: ["currentUser"],
    queryFn: () => apiClient.get<User>("/auth/me"),
  });

  const {
    data: ticketData,
    isLoading,
    isError,
  } = useQuery<SupportAssignedTicketsResponse>({
    queryKey: ["supportTickets"],
    queryFn: () =>
      apiClient.get<SupportAssignedTicketsResponse>("/tickets/assigned"),
    refetchInterval: 30_000,
  });

  const resolveMutation = useMutation<
    ResolveTicketResponse,
    ApiError,
    { ticketId: number; resolutionComment: string }
  >({
    mutationFn: ({ ticketId, resolutionComment }) =>
      apiClient.patch<ResolveTicketResponse>(`/tickets/${ticketId}/resolve`, {
        resolution_comment: resolutionComment,
      }),
    onSuccess: (res) => {
      const nextMsg = res.next_assigned_ticket
        ? ` Ticket #${res.next_assigned_ticket.ticket_id} has been automatically assigned to you.`
        : " No pending tickets are currently waiting in the queue.";
      setBanner({
        text: `Ticket #${res.resolved_ticket.ticket_id} marked as resolved.${nextMsg}`,
      });
      setResolveTarget(null);
      queryClient.invalidateQueries({ queryKey: ["supportTickets"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (err) => {
      // The deadline passed before resolving: load the overdue popup.
      // This popup stays open underneath, so the typed comment is kept.
      if (err.errorCode === "OVERDUE_REASON_REQUIRED") {
        resolveMutation.reset();
        queryClient.invalidateQueries({ queryKey: ["supportTickets"] });
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
      }
    },
  });

  const openResolveModal = (ticket: SupportTicket) => {
    setBanner(null);
    setComment("");
    resolveMutation.reset();
    setResolveTarget(ticket);
  };

  const closeResolveModal = () => {
    if (!resolveMutation.isPending) setResolveTarget(null);
  };

  const handleResolveSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!resolveTarget || !comment.trim() || resolveMutation.isPending) return;
    resolveMutation.mutate({
      ticketId: resolveTarget.ticket_id,
      resolutionComment: comment.trim(),
    });
  };

  if (!user) return null;

  const activeTicket = ticketData?.active_ticket ?? null;
  const resolvedTickets = ticketData?.resolved_tickets ?? [];

  const needsOverdueReason = activeTicket?.needs_overdue_reason ?? false;

  return (
    // inert blocks clicks and keyboard use while an overdue reason is owed
    <div className="min-h-screen bg-gray-50" inert={needsOverdueReason}>
      <Navbar user={user} />

      {activeTicket && needsOverdueReason && (
        <OverdueReasonModal key={activeTicket.ticket_id} ticket={activeTicket} />
      )}

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        {/* Header */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">
            Support Dashboard
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Welcome, {user.name}. Manage your active assigned ticket and review
            your resolved history.
          </p>
        </div>

        {banner && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {banner.text}
          </div>
        )}

        {/* Active Assigned Ticket */}
        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Active Ticket
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                You handle one active ticket at a time. Resolving it
                automatically pulls the next waiting ticket.
              </p>
            </div>
          </div>

          {isLoading ? (
            <p className="mt-6 text-sm text-gray-500">
              Loading assigned tickets...
            </p>
          ) : isError ? (
            <div className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              Unable to load your assigned tickets. Please refresh the page.
            </div>
          ) : !activeTicket ? (
            <div className="mt-6 rounded-lg border border-dashed border-gray-300 p-8 text-center">
              <p className="text-sm font-medium text-gray-900">
                No active ticket assigned
              </p>
              <p className="mt-1 text-sm text-gray-500">
                You are currently free. New tickets will be routed to you
                automatically.
              </p>
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50/60 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-gray-500">
                      #{activeTicket.ticket_id}
                    </span>
                    <h3 className="text-lg font-bold text-gray-900">
                      {activeTicket.subject}
                    </h3>
                    <span className="rounded-md bg-gray-200/70 px-2.5 py-0.5 text-xs font-medium text-gray-800">
                      {activeTicket.category_name}
                    </span>
                  </div>

                  <p className="text-xs text-gray-500">
                    Raised by{" "}
                    <span className="font-medium text-gray-800">
                      {activeTicket.employee_name}
                    </span>{" "}
                    ({activeTicket.employee_email})
                  </p>
                </div>

                <span
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
                    SLA_BADGE_STYLES[activeTicket.sla_status]
                  }`}
                >
                  {activeTicket.sla_status === "OVERDUE"
                    ? "OVERDUE"
                    : "ON TIME"}
                </span>
              </div>

              <p className="mt-4 whitespace-pre-line text-sm text-gray-700">
                {activeTicket.description}
              </p>

              <div className="mt-4 grid grid-cols-3 gap-3 rounded-lg border border-gray-200 bg-white p-4 text-xs text-gray-600">
                <div>
                  <span className="block font-medium text-gray-400">
                    Created At
                  </span>
                  <span className="mt-0.5 block font-semibold text-gray-800">
                    {formatUtcTimestamp(activeTicket.created_at)}
                  </span>
                </div>
                <div>
                  <span className="block font-medium text-gray-400">
                    Assigned At
                  </span>
                  <span className="mt-0.5 block font-semibold text-gray-800">
                    {formatUtcTimestamp(activeTicket.assigned_at)}
                  </span>
                </div>
                <div>
                  <span className="block font-medium text-gray-400">
                    SLA Due By
                  </span>
                  <span
                    className={`mt-0.5 block font-semibold ${
                      activeTicket.sla_status === "OVERDUE"
                        ? "text-red-600"
                        : "text-gray-800"
                    }`}
                  >
                    {formatUtcTimestamp(activeTicket.due_at)}
                  </span>
                </div>
              </div>

              {activeTicket.has_image && (
                <div className="mt-5">
                  <p className="mb-2 text-xs font-medium text-gray-600">
                    Attached Screenshot
                  </p>
                  <a
                    href={`/api/v1/tickets/${activeTicket.ticket_id}/image`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block overflow-hidden rounded-lg border border-gray-200 bg-white"
                  >
                    <img
                      src={`/api/v1/tickets/${activeTicket.ticket_id}/image`}
                      alt={`Attachment for ticket #${activeTicket.ticket_id}`}
                      className="max-h-72 w-auto object-contain"
                    />
                  </a>
                </div>
              )}

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => openResolveModal(activeTicket)}
                  className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
                >
                  Mark Resolved
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Resolved Tickets History */}
        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Resolved Tickets History
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Tickets you have completed.
              </p>
            </div>
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
              {resolvedTickets.length}{" "}
              {resolvedTickets.length === 1 ? "ticket" : "tickets"}
            </span>
          </div>

          {isLoading ? (
            <p className="mt-6 text-sm text-gray-500">Loading history...</p>
          ) : resolvedTickets.length === 0 ? (
            <p className="mt-6 text-center text-sm text-gray-500">
              No resolved tickets yet.
            </p>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="pb-3 pr-4">ID</th>
                    <th className="pb-3 pr-4">Subject</th>
                    <th className="pb-3 pr-4">Category</th>
                    <th className="pb-3 pr-4">Employee</th>
                    <th className="pb-3 pr-4">SLA</th>
                    <th className="pb-3 pr-4">Resolved At</th>
                    <th className="pb-3 pr-4">Comment</th>
                    <th className="pb-3 text-right">Attachment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {resolvedTickets.map((ticket) => {
                    const isCommentOpen = openCommentId === ticket.ticket_id;
                    return (
                      <Fragment key={ticket.ticket_id}>
                        <tr>
                          <td className="py-3 pr-4 font-mono text-xs font-semibold text-gray-600">
                            #{ticket.ticket_id}
                          </td>
                          <td className="py-3 pr-4 font-medium text-gray-900">
                            {ticket.subject}
                          </td>
                          <td className="py-3 pr-4 text-gray-600">
                            {ticket.category_name}
                          </td>
                          <td className="py-3 pr-4 text-gray-600">
                            {ticket.employee_name}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                SLA_BADGE_STYLES[ticket.sla_status]
                              }`}
                            >
                              {ticket.sla_status === "OVERDUE"
                                ? "OVERDUE"
                                : "ON TIME"}
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-xs text-gray-500">
                            {formatUtcTimestamp(ticket.resolved_at)}
                          </td>
                          <td className="py-3 pr-4 text-xs">
                            {ticket.resolution_comment || ticket.overdue_reason ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenCommentId(isCommentOpen ? null : ticket.ticket_id)
                                }
                                aria-expanded={isCommentOpen}
                                className="font-medium text-blue-600 hover:underline"
                              >
                                {isCommentOpen ? "Hide" : "View"}
                              </button>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                          <td className="py-3 text-right text-xs">
                            {ticket.has_image ? (
                              <a
                                href={`/api/v1/tickets/${ticket.ticket_id}/image`}
                                target="_blank"
                                rel="noreferrer"
                                className="font-medium text-blue-600 hover:underline"
                              >
                                View
                              </a>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                        </tr>
                        {isCommentOpen && (
                          <tr>
                            <td colSpan={8} className="pb-4">
                              <div className="space-y-3 whitespace-pre-line rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700 [overflow-wrap:anywhere]">
                                {ticket.resolution_comment && (
                                  <div>
                                    <p className="text-xs font-semibold text-gray-500">
                                      Resolution comment
                                    </p>
                                    <p>{ticket.resolution_comment}</p>
                                  </div>
                                )}
                                {ticket.overdue_reason && (
                                  <div>
                                    <p className="text-xs font-semibold text-gray-500">
                                      Overdue reason
                                    </p>
                                    <p>{ticket.overdue_reason}</p>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Popup that collects the required comment before resolving */}
      {resolveTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
          onKeyDown={(e) => {
            if (e.key === "Escape") closeResolveModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="resolve-title"
            className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"
          >
            <h3 id="resolve-title" className="text-lg font-bold text-gray-900">
              Resolve Ticket #{resolveTarget.ticket_id}
            </h3>
            <p className="mt-1 text-sm text-gray-500 [overflow-wrap:anywhere]">
              {resolveTarget.subject}
            </p>

            {resolveMutation.isError && (
              <div className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {resolveMutation.error.message}
              </div>
            )}

            <form onSubmit={handleResolveSubmit} className="mt-4">
              <label
                htmlFor="resolution-comment"
                className="block text-sm font-medium text-gray-700"
              >
                Resolution comment <span className="text-red-500">*</span>
              </label>
              <textarea
                id="resolution-comment"
                required
                autoFocus
                rows={6}
                maxLength={MAX_COMMENT_LENGTH}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How was the issue fixed?"
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <div className="mt-1 text-right text-xs text-gray-400">
                {comment.length}/{MAX_COMMENT_LENGTH}
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeResolveModal}
                  disabled={resolveMutation.isPending}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!comment.trim() || resolveMutation.isPending}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {resolveMutation.isPending ? "Resolving..." : "Mark Resolved"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
