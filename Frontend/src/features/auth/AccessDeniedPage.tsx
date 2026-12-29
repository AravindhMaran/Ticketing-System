import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { AuthLayout } from "../../components/AuthLayout";
import { buttonClass } from "../../components/ui/Button";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../lib/apiClient";
import type { AccessDeniedReasonResponse } from "../../types/auth.types";

export function AccessDeniedPage() {
  // Fetch the rejection reason tied to the short-lived access_denied_info cookie
  const { data, isLoading } = useQuery<AccessDeniedReasonResponse>({
    queryKey: ["accessDeniedReason"],
    queryFn: () =>
      apiClient.get<AccessDeniedReasonResponse>("/auth/access-denied-reason"),
    retry: false,
  });

  const isRejected =
    data?.status === "REJECTED" && Boolean(data.rejection_reason);

  if (isLoading) {
    return (
      <AuthLayout>
        <p className="text-muted">Checking account status...</p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      {isRejected && <StatusBadge status="REJECTED" />}
      <h1 className="mt-4 text-3xl font-bold">
        {isRejected
          ? "Your access request was not approved"
          : "You don't have access"}
      </h1>

      {isRejected ? (
        <>
          <p className="mt-2 text-muted">
            An administrator reviewed your request and gave this reason:
          </p>
          <p className="mt-5 max-h-72 overflow-y-auto rounded-md bg-brick-50 px-5 py-4 leading-relaxed whitespace-pre-line wrap-anywhere">
            {data?.rejection_reason}
          </p>
        </>
      ) : (
        <p className="mt-2 text-muted">
          This account can't be used to sign in. If your request was rejected,
          sign in again to see the reason.
        </p>
      )}

      <p className="mt-6 text-sm text-muted">
        Think this is a mistake? Contact your administrator.
      </p>
      <Link
        to="/login"
        className={`${buttonClass({ variant: "secondary" })} mt-6`}
      >
        Back to sign in
      </Link>
    </AuthLayout>
  );
}
