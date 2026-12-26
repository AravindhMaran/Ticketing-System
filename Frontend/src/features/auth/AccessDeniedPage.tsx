import { Link } from "react-router";

export function AccessDeniedPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold text-red-700">Access Denied</h1>
        <p className="mt-2 text-sm text-gray-600">
          Your account request was rejected or your account has been
          deactivated. Please contact your Administrator for assistance.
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
