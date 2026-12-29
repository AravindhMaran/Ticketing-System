import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { LongTextField } from "../../components/ui/Field";
import { Notice } from "../../components/ui/Notice";
import { ApiError, apiClient } from "../../lib/apiClient";
import { formatUtcTimestamp } from "../../lib/formatDate";
import type { SupportTicket } from "../../types/ticket.types";
import { useLogout } from "../auth/useLogout";

/** Has no way to close on purpose: it stays until the reason is submitted. */
export function OverdueReasonDialog({ ticket }: { ticket: SupportTicket }) {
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || isBusy) return;
    submitMutation.mutate(reason.trim());
  };

  return (
    <Dialog title={`Ticket #${ticket.ticket_id} is overdue`}>
      <p className="mt-1 text-sm text-muted wrap-anywhere">{ticket.subject}</p>
      <p className="mt-1 text-sm font-semibold text-brick-700">
        It was due {formatUtcTimestamp(ticket.due_at)}.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        {submitMutation.isError && (
          <Notice tone="error">{submitMutation.error.message}</Notice>
        )}
        {logoutMutation.isError && (
          <Notice tone="error">Sign out failed. Please try again.</Notice>
        )}

        <LongTextField
          id="overdue-reason"
          label="Overdue reason"
          value={reason}
          onChange={setReason}
          maxLength={2000}
          placeholder="Why was the ticket not resolved in time?"
          autoFocus
        />

        <div className="flex items-center justify-between gap-3">
          <Button
            variant="quiet"
            onClick={() => logoutMutation.mutate()}
            disabled={isBusy}
            className="-ml-4"
          >
            {logoutMutation.isPending ? "Signing out..." : "Sign out"}
          </Button>
          <Button type="submit" disabled={!reason.trim() || isBusy}>
            {submitMutation.isPending ? "Submitting..." : "Submit reason"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
