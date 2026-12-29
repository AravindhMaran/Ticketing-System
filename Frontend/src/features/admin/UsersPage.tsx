import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { LongTextField } from "../../components/ui/Field";
import { Notice } from "../../components/ui/Notice";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { Table, TableMessage, Td } from "../../components/ui/Table";
import { ApiError, apiClient } from "../../lib/apiClient";
import type {
  AccountStatus,
  UserAdminListItem,
  UserApproveResponse,
  UserDeleteResponse,
  UserRejectPayload,
  UserRejectResponse,
} from "../../types/auth.types";

const MAX_REASON_LENGTH = 1000;

const FILTERS = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "ALL", label: "All" },
] as const;

export function UsersPage() {
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<AccountStatus | "ALL">(
    "PENDING"
  );
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<UserAdminListItem | null>(
    null
  );
  const [reason, setReason] = useState("");
  // Stores the user selected for deletion while the confirmation modal is open
  const [deleteTarget, setDeleteTarget] = useState<UserAdminListItem | null>(
    null
  );
  // The rejected user whose reason is open in the popup
  const [reasonTarget, setReasonTarget] = useState<UserAdminListItem | null>(
    null
  );

  const showReviewer = statusFilter !== "PENDING";
  const showReason = statusFilter === "REJECTED" || statusFilter === "ALL";
  const queryPath =
    statusFilter === "ALL"
      ? "/admin/users"
      : `/admin/users?status=${statusFilter}`;

  const { data: users = [], isLoading, isError } = useQuery<UserAdminListItem[]>({
    queryKey: ["adminUsers", statusFilter],
    queryFn: () => apiClient.get<UserAdminListItem[]>(queryPath),
  });

  const approveMutation = useMutation<UserApproveResponse, ApiError, number>({
    mutationFn: (userId) =>
      apiClient.patch<UserApproveResponse>(`/admin/users/${userId}/approve`),
    onSuccess: (res) => {
      setBanner({ type: "success", text: res.message });
      queryClient.invalidateQueries({ queryKey: ["adminUsers"] });
    },
    onError: (err) => {
      setBanner({ type: "error", text: err.message });
    },
  });

  const rejectMutation = useMutation<
    UserRejectResponse,
    ApiError,
    { userId: number; payload: UserRejectPayload }
  >({
    mutationFn: ({ userId, payload }) =>
      apiClient.patch<UserRejectResponse>(
        `/admin/users/${userId}/reject`,
        payload
      ),
    onSuccess: (res) => {
      setRejectTarget(null);
      setBanner({ type: "success", text: res.message });
      queryClient.invalidateQueries({ queryKey: ["adminUsers"] });
    },
  });

  // Sends the DELETE request to soft-delete a non-admin user
  const deleteMutation = useMutation<UserDeleteResponse, ApiError, number>({
    mutationFn: (userId) =>
      apiClient.delete<UserDeleteResponse>(`/admin/users/${userId}`),
    onSuccess: (res) => {
      setDeleteTarget(null);
      setBanner({ type: "success", text: res.message });
      queryClient.invalidateQueries({ queryKey: ["adminUsers"] });
    },
  });

  const openRejectModal = (user: UserAdminListItem) => {
    setBanner(null);
    setReason("");
    rejectMutation.reset();
    setRejectTarget(user);
  };

  const closeRejectModal = () => {
    if (!rejectMutation.isPending) setRejectTarget(null);
  };

  // Opens the delete confirmation popup and clears any prior mutation error
  const openDeleteModal = (user: UserAdminListItem) => {
    setBanner(null);
    deleteMutation.reset();
    setDeleteTarget(user);
  };

  // Closes the delete confirmation popup unless deletion is currently running
  const closeDeleteModal = () => {
    if (!deleteMutation.isPending) setDeleteTarget(null);
  };

  const handleRejectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || !reason.trim() || rejectMutation.isPending) return;
    rejectMutation.mutate({
      userId: rejectTarget.user_id,
      payload: { reason: reason.trim() },
    });
  };

  // Confirms and executes the delete mutation for the selected user
  const handleDeleteConfirm = () => {
    if (!deleteTarget || deleteMutation.isPending) return;
    deleteMutation.mutate(deleteTarget.user_id);
  };

  // Disables row action buttons while any approve, reject, or delete request is in progress
  const isAnyActionPending =
    approveMutation.isPending ||
    rejectMutation.isPending ||
    deleteMutation.isPending;

  return (
    <>
      <PageHeader title="Users">
        <div
          role="group"
          aria-label="Filter by status"
          className="flex rounded-md border border-line bg-white p-1"
        >
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              aria-pressed={statusFilter === filter.value}
              onClick={() => {
                setBanner(null);
                setStatusFilter(filter.value);
              }}
              className={`rounded px-3.5 py-1.5 text-sm font-semibold ${
                statusFilter === filter.value
                  ? "bg-petrol-600 text-white"
                  : "text-muted hover:text-ink"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </PageHeader>

      {banner && (
        <div className="mb-6">
          <Notice tone={banner.type}>{banner.text}</Notice>
        </div>
      )}

      {isLoading ? (
        <TableMessage title="Loading users..." />
      ) : isError && users.length === 0 ? (
        <TableMessage title="Users could not be loaded">
          Refresh the page to try again.
        </TableMessage>
      ) : users.length === 0 ? (
        statusFilter === "PENDING" ? (
          <TableMessage title="No one is waiting for approval">
            New registrations are listed here.
          </TableMessage>
        ) : (
          <TableMessage title="No users to show" />
        )
      ) : (
        <Table
          headings={[
            "Name",
            "Employee ID",
            "Department",
            "Status",
            ...(showReviewer ? ["Reviewed by"] : []),
            ...(showReason ? ["Reason"] : []),
            "",
          ]}
        >
          {users.map((user) => (
            <tr key={user.user_id}>
              <Td>
                <span className="block font-semibold">{user.name}</span>
                <span
                  className="block max-w-40 truncate text-muted"
                  title={user.email}
                >
                  {user.email}
                </span>
              </Td>
              <Td>{user.employee_id}</Td>
              <Td>{user.role_name}</Td>
              <Td>
                <StatusBadge status={user.account_status} />
              </Td>
              {showReviewer && (
                <Td className="text-muted">
                  {user.account_status === "PENDING" ? (
                    "—"
                  ) : (
                    <span
                      className="block max-w-40 truncate"
                      title={user.modified_by}
                    >
                      {user.modified_by}
                    </span>
                  )}
                </Td>
              )}
              {showReason && (
                <Td className="whitespace-nowrap text-muted">
                  {user.rejection_reason ? (
                    <button
                      type="button"
                      onClick={() => setReasonTarget(user)}
                      className="font-semibold text-petrol-600 hover:text-petrol-900 hover:underline"
                    >
                      Read reason
                    </button>
                  ) : (
                    "—"
                  )}
                </Td>
              )}
              <Td className="py-3">
                <div className="flex justify-end gap-2">
                  {user.account_status === "PENDING" && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => approveMutation.mutate(user.user_id)}
                        disabled={isAnyActionPending}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openRejectModal(user)}
                        disabled={isAnyActionPending}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                  <Button
                    size="sm"
                    variant="quiet"
                    onClick={() => openDeleteModal(user)}
                    disabled={isAnyActionPending}
                  >
                    Delete
                  </Button>
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      )}

      {reasonTarget && (
        <Dialog
          title={`Why ${reasonTarget.name} was rejected`}
          onClose={() => setReasonTarget(null)}
        >
          <p className="mt-4 text-sm leading-relaxed whitespace-pre-line wrap-anywhere">
            {reasonTarget.rejection_reason}
          </p>
        </Dialog>
      )}

      {rejectTarget && (
        <Dialog title={`Reject ${rejectTarget.name}?`} onClose={closeRejectModal}>
          <p className="mt-1 text-sm text-muted wrap-anywhere">
            The reason will be emailed to {rejectTarget.email}.
          </p>
          <form onSubmit={handleRejectSubmit} className="mt-6 space-y-5">
            {rejectMutation.isError && (
              <Notice tone="error">{rejectMutation.error.message}</Notice>
            )}
            <LongTextField
              id="rejection-reason"
              label="Rejection reason"
              value={reason}
              onChange={setReason}
              maxLength={MAX_REASON_LENGTH}
              autoFocus
            />
            <div className="flex justify-end gap-3">
              <Button
                variant="secondary"
                onClick={closeRejectModal}
                disabled={rejectMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="danger"
                disabled={!reason.trim() || rejectMutation.isPending}
              >
                {rejectMutation.isPending ? "Rejecting..." : "Reject user"}
              </Button>
            </div>
          </form>
        </Dialog>
      )}

      {deleteTarget && (
        <Dialog title={`Delete ${deleteTarget.name}?`} onClose={closeDeleteModal}>
          <div className="mt-2 space-y-5">
            <p className="text-sm text-muted wrap-anywhere">
              {deleteTarget.email} will lose access immediately and can't
              register again.
            </p>
            {deleteTarget.has_active_ticket && (
              <Notice tone="warning">
                This user has 1 active ticket. It will be reassigned.
              </Notice>
            )}
            {deleteMutation.isError && (
              <Notice tone="error">{deleteMutation.error.message}</Notice>
            )}
            <div className="flex justify-end gap-3">
              <Button
                variant="secondary"
                onClick={closeDeleteModal}
                disabled={deleteMutation.isPending}
                data-autofocus
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={handleDeleteConfirm}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? "Deleting..." : "Delete user"}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
