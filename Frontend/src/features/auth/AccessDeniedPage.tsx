import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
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
      <div className="flex min-h-screen items-center justify-center text-gray-600">
        Checking account status...
      </div>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      {/* Ticket-style card: the decision on top, the next step on the stub below */}
      <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="px-6 pb-7 pt-8 sm:px-9">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            aria-hidden="true"
            className="h-9 w-9 text-red-600"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="m15 9-6 6M9 9l6 6" />
          </svg>

          <h1 className="mt-4 text-2xl font-bold text-gray-900">
            {isRejected
              ? "Your access request was not approved"
              : "You don't have access"}
          </h1>

          {isRejected ? (
            <>
              <p className="mt-2 text-sm text-gray-600">
                An administrator reviewed your request and gave this reason:
              </p>
              <p className="mt-4 whitespace-pre-line rounded-lg bg-red-50 px-5 py-4 text-base leading-relaxed text-gray-900 wrap-anywhere">
                {data?.rejection_reason}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              This account can't be used to sign in. If your request was
              rejected, sign in again to see the reason.
            </p>
          )}
        </div>

        {/* Perforated line with a notch cut into each side of the card */}
        <div aria-hidden="true" className="relative h-6">
          <div className="absolute inset-x-6 top-1/2 border-t-2 border-dashed border-gray-200" />
          <div className="absolute -left-3 h-6 w-6 rounded-full border border-gray-200 bg-gray-50 [clip-path:inset(0_0_0_calc(50%-1px))]" />
          <div className="absolute -right-3 h-6 w-6 rounded-full border border-gray-200 bg-gray-50 [clip-path:inset(0_calc(50%-1px)_0_0)]" />
        </div>

        <div className="flex flex-col gap-5 px-6 pb-8 pt-5 sm:flex-row sm:items-center sm:justify-between sm:px-9">
          <p className="text-sm leading-relaxed text-gray-600">
            Think this is a mistake? Contact your administrator.
          </p>
          <Link
            to="/login"
            className="shrink-0 rounded-lg bg-gray-900 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900"
          >
            Back to Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
