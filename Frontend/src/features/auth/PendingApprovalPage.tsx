import { Link } from "react-router";

export function PendingApprovalPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-xl font-bold text-amber-700">
          ⏳
        </div>
        <h1 className="mt-4 text-xl font-bold text-gray-900">
          Waiting for Admin Approval
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Your registration details have been saved. Once an Administrator
          approves your account, you will receive an email confirmation and can
          sign in via Google SSO to access your dashboard.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-block rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-800"
        >
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
