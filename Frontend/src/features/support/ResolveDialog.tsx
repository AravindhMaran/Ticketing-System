import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { LongTextField } from "../../components/ui/Field";
import { Notice } from "../../components/ui/Notice";
import { ApiError, apiClient } from "../../lib/apiClient";
import type {
  ResolveTicketResponse,
  SupportTicket,
} from "../../types/ticket.types";

export function ResolveDialog({
  ticket,
  onClose,
  onResolved,
}: {
  ticket: SupportTicket;
  onClose: () => void;
  onResolved: (result: ResolveTicketResponse) => void;
}) {
  const queryClient = useQueryClient();
  const [comment, setComment] = useState("");

  const resolveMutation = useMutation<ResolveTicketResponse, ApiError, string>({
    mutationFn: (resolutionComment) =>
      apiClient.patch<ResolveTicketResponse>(
        `/tickets/${ticket.ticket_id}/resolve`,
        { resolution_comment: resolutionComment }
      ),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["supportTickets"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      onResolved(result);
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

  const close = () => {
    if (!resolveMutation.isPending) onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim() || resolveMutation.isPending) return;
    resolveMutation.mutate(comment.trim());
  };

  return (
    <Dialog title={`Resolve ticket #${ticket.ticket_id}`} onClose={close}>
      <p className="mt-1 text-sm text-muted wrap-anywhere">{ticket.subject}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        {resolveMutation.isError && (
          <Notice tone="error">{resolveMutation.error.message}</Notice>
        )}

        <LongTextField
          id="resolution-comment"
          label="Resolution comment"
          value={comment}
          onChange={setComment}
          maxLength={2000}
          placeholder={`How was it fixed? ${ticket.employee_name} will see this.`}
          autoFocus
        />

        <div className="flex justify-end gap-3">
          <Button
            variant="secondary"
            onClick={close}
            disabled={resolveMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!comment.trim() || resolveMutation.isPending}
          >
            {resolveMutation.isPending ? "Resolving..." : "Mark resolved"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
