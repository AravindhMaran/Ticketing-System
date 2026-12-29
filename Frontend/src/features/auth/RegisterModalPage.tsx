import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { AuthLayout } from "../../components/AuthLayout";
import { Button, buttonClass } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Field, inputClass } from "../../components/ui/Field";
import { Notice } from "../../components/ui/Notice";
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
    <AuthLayout>
      <Dialog title="Complete your registration">
        <p className="mt-1 text-sm text-muted">
          An administrator will review your request.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {rolesError && (
            <Notice tone="error">
              Your Google sign-in session expired. Please{" "}
              <a href="/login" className="underline">
                sign in again
              </a>
              .
            </Notice>
          )}

          {registerMutation.isError && (
            <Notice tone="error">{registerMutation.error.message}</Notice>
          )}

          <Field id="employee-id" label="Employee ID">
            <input
              id="employee-id"
              type="text"
              required
              data-autofocus
              placeholder="e.g. EMP1042"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className={`${inputClass} h-10`}
            />
          </Field>

          <Field id="department" label="Department">
            <select
              id="department"
              required
              disabled={rolesLoading || rolesError}
              value={roleId}
              onChange={(e) =>
                setRoleId(e.target.value ? Number(e.target.value) : "")
              }
              className={`${inputClass} h-10`}
            >
              <option value="">
                {rolesLoading ? "Loading departments..." : "Select a department"}
              </option>
              {roles?.map((role) => (
                <option key={role.role_id} value={role.role_id}>
                  {role.role_name}
                </option>
              ))}
            </select>
          </Field>

          <div className="flex justify-end gap-3 pt-2">
            <a href="/login" className={buttonClass({ variant: "secondary" })}>
              Cancel
            </a>
            <Button
              type="submit"
              disabled={registerMutation.isPending || rolesLoading || rolesError}
            >
              {registerMutation.isPending ? "Submitting..." : "Submit request"}
            </Button>
          </div>
        </form>
      </Dialog>
    </AuthLayout>
  );
}
