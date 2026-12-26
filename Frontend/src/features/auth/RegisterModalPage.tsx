import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { ApiError, apiClient } from "../../lib/apiClient";
import type {
  Role,
  UserRegisterPayload,
  UserRegisterResponse,
} from "../../types/auth.types";

export function RegisterModalPage() {
  const navigate = useNavigate();
  const [employeeId, setEmployeeId] = useState("");
  const [roleId, setRoleId] = useState<number | "">("");

  const {
    data: roles,
    isLoading: rolesLoading,
    isError: rolesError,
  } = useQuery<Role[]>({
    queryKey: ["registrableRoles"],
    queryFn: () => apiClient.get<Role[]>("/roles/registrable"),
    retry: false,
  });

  const registerMutation = useMutation<
    UserRegisterResponse,
    ApiError,
    UserRegisterPayload
  >({
    mutationFn: (payload) =>
      apiClient.post<UserRegisterResponse>("/auth/register", payload),
    onSuccess: () => {
      navigate("/pending-approval", { replace: true });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId.trim() || roleId === "") return;

    registerMutation.mutate({
      employee_id: employeeId.trim(),
      role_id: Number(roleId),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-xl font-bold text-gray-900">
          Complete Your Registration
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Enter your Employee ID and select your department to request access.
        </p>

        {rolesError && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            Your Google sign-in session expired. Please{" "}
            <a href="/login" className="font-semibold underline">
              sign in again
            </a>
            .
          </div>
        )}

        {registerMutation.isError && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {registerMutation.error.message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Employee ID
            </label>
            <input
              type="text"
              required
              placeholder="e.g. EMP1042"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Department
            </label>
            <select
              required
              disabled={rolesLoading || rolesError}
              value={roleId}
              onChange={(e) =>
                setRoleId(e.target.value ? Number(e.target.value) : "")
              }
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="">
                {rolesLoading ? "Loading departments..." : "Select Department"}
              </option>
              {roles?.map((role) => (
                <option key={role.role_id} value={role.role_id}>
                  {role.role_name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <a
              href="/login"
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </a>
            <button
              type="submit"
              disabled={registerMutation.isPending || rolesLoading || rolesError}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {registerMutation.isPending ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
