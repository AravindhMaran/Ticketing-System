import { useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiClient } from "../../lib/apiClient";
import { formatUtcTimestamp } from "../../lib/formatDate";
import type { SupportTicket } from "../../types/ticket.types";
import { useLogout } from "../auth/useLogout";

const MAX_REASON_LENGTH = 2000;

// Has no close button on purpose: it stays until the reason is submitted.
// Rendered outside the dashboard so the dashboard behind it can be made inert.
export function OverdueReasonModal({ ticket }: { ticket: SupportTicket }) {
  const queryClient = useQueryClient();
  const logoutMutation = useLogout();
  const [reason, setReason] = useState("");

  const submitMutation = useMutation<SupportTicket, ApiError, string>({
    mutationFn: (overdueReason) =>
      apiClient.patch<SupportTicket>(
        `/tickets/${ticket.ticket_id}/overdue-reason`,
        { overdue_reason: overdueReason }
      ),
    // Also refresh on failure: the ticket may have been handled in another tab
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ["supportTickets"] }),
  });

  const isBusy = submitMutation.isPending || logoutMutation.isPending;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!reason.trim() || isBusy) return;
    submitMutation.mutate(reason.trim());
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="overdue-title"
        className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"
      >
        <h3 id="overdue-title" className="text-lg font-bold text-gray-900">
          Ticket #{ticket.ticket_id} is overdue
        </h3>
        <p className="mt-1 text-sm text-gray-500 [overflow-wrap:anywhere]">
          {ticket.subject}
        </p>
        <p className="mt-1 text-sm font-medium text-red-600">
          Was due by {formatUtcTimestamp(ticket.due_at)}
        </p>

        {(submitMutation.isError || logoutMutation.isError) && (
          <div className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {submitMutation.error?.message ??
              "Sign out failed. Please try again."}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4">
          <label
            htmlFor="overdue-reason"
            className="block text-sm font-medium text-gray-700"
          >
            Overdue reason <span className="text-red-500">*</span>
          </label>
          <textarea
            id="overdue-reason"
            required
            autoFocus
            rows={6}
            maxLength={MAX_REASON_LENGTH}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why was the ticket not resolved in time?"
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <div className="mt-1 flex justify-between text-xs text-gray-400">
            <span>Submit the reason to continue working.</span>
            <span>
              {reason.length}/{MAX_REASON_LENGTH}
            </span>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => logoutMutation.mutate()}
              disabled={isBusy}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {logoutMutation.isPending ? "Signing out..." : "Sign out"}
            </button>
            <button
              type="submit"
              disabled={!reason.trim() || isBusy}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitMutation.isPending ? "Submitting..." : "Submit reason"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
