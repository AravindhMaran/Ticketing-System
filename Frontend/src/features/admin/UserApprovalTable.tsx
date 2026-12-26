import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiClient } from "../../lib/apiClient";
import type {
  ApprovalStatus,
  UserAdminListItem,
  UserApproveResponse,
  UserRejectPayload,
  UserRejectResponse,
} from "../../types/auth.types";

const MAX_REASON_LENGTH = 1000;

export function UserApprovalTable() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | "ALL">(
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

  const showReason = statusFilter === "REJECTED" || statusFilter === "ALL";

  const queryPath =
    statusFilter === "ALL"
      ? "/admin/users"
      : `/admin/users?status=${statusFilter}`;

  const { data: users, isLoading } = useQuery<UserAdminListItem[]>({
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

  const openRejectModal = (user: UserAdminListItem) => {
    setBanner(null);
    setReason("");
    rejectMutation.reset();
    setRejectTarget(user);
  };

  const closeRejectModal = () => {
    if (!rejectMutation.isPending) setRejectTarget(null);
  };

  const handleRejectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || !reason.trim() || rejectMutation.isPending) return;

    rejectMutation.mutate({
      userId: rejectTarget.user_id,
      payload: { reason: reason.trim() },
    });
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            User Registrations & Approvals
          </h2>
          <p className="text-sm text-gray-500">
            Approve or reject Employee and Support access requests.
          </p>
        </div>

        <div className="flex gap-2">
          {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map(
            (tab) => (
              <button
                key={tab}
                onClick={() => {
                  setBanner(null);
                  setStatusFilter(tab);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  statusFilter === tab
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {tab}
              </button>
            )
          )}
        </div>
      </div>

      {banner && (
        <div
          className={`mt-4 rounded-lg p-3 text-sm ${
            banner.type === "success"
              ? "bg-green-50 text-green-800"
              : "bg-red-50 text-red-700"
          }`}
        >
          {banner.text}
        </div>
      )}

      <div className="mt-6 overflow-x-auto">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-gray-500">
            Loading users...
          </p>
        ) : !users || users.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            No users found for filter "{statusFilter}".
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
              <tr>
                <th className="pb-3 pr-4">Employee ID</th>
                <th className="pb-3 pr-4">Name</th>
                <th className="pb-3 pr-4">Email</th>
                <th className="pb-3 pr-4">Department</th>
                <th className="pb-3 pr-4">Status</th>
                {showReason && (
                  <th className="pb-3 pr-4">Rejection Reason</th>
                )}
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map((u) => (
                <tr key={u.user_id}>
                  <td className="py-3 pr-4 font-mono text-xs font-semibold">
                    {u.employee_id}
                  </td>
                  <td className="py-3 pr-4 font-medium text-gray-900">
                    {u.name}
                  </td>
                  <td className="py-3 pr-4 text-gray-600">{u.email}</td>
                  <td className="py-3 pr-4">{u.role_name}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        u.approval_status === "APPROVED"
                          ? "bg-green-100 text-green-800"
                          : u.approval_status === "PENDING"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {u.approval_status}
                    </span>
                  </td>
                  {showReason && (
                    <td className="max-w-xs whitespace-pre-line break-words py-3 pr-4 text-gray-600">
                      {u.rejection_reason ?? "—"}
                    </td>
                  )}
                  <td className="py-3 text-right">
                    {u.approval_status === "PENDING" ? (
                      <div className="inline-flex gap-2">
                        <button
                          onClick={() => approveMutation.mutate(u.user_id)}
                          disabled={
                            approveMutation.isPending || rejectMutation.isPending
                          }
                          className="rounded-md bg-green-600 px-3 py-1 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => openRejectModal(u)}
                          disabled={
                            approveMutation.isPending || rejectMutation.isPending
                          }
                          className="rounded-md bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">
                        By {u.modified_by}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
          onKeyDown={(e) => {
            if (e.key === "Escape") closeRejectModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-modal-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2
              id="reject-modal-title"
              className="text-xl font-bold text-gray-900"
            >
              Reject Registration
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              This feedback will be emailed to {rejectTarget.name} (
              {rejectTarget.email}).
            </p>

            {rejectMutation.isError && (
              <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {rejectMutation.error.message}
              </div>
            )}

            <form onSubmit={handleRejectSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="rejection-reason"
                  className="block text-sm font-medium text-gray-700"
                >
                  Rejection reason
                </label>
                <textarea
                  id="rejection-reason"
                  required
                  autoFocus
                  rows={4}
                  maxLength={MAX_REASON_LENGTH}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                <p className="mt-1 text-right text-xs text-gray-500">
                  {reason.length}/{MAX_REASON_LENGTH}
                </p>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeRejectModal}
                  disabled={rejectMutation.isPending}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!reason.trim() || rejectMutation.isPending}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {rejectMutation.isPending ? "Rejecting..." : "Reject User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
