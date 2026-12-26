import { useSearchParams } from "react-router";

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const oauthError = searchParams.get("error");

  const handleGoogleLogin = () => {
    window.location.href = "/api/v1/auth/google/login";
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">Ticketing System</h1>
        <p className="mt-2 text-sm text-gray-600">
          Sign in with your Google Workspace account to access your dashboard.
        </p>

        {oauthError && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            Google sign-in failed ({oauthError}). Please try again.
          </div>
        )}

        <button
          onClick={handleGoogleLogin}
          className="mt-6 flex w-full items-center justify-center gap-3 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus:outline-none"
        >
          Sign in with Google
        </button>
      </div>
    </div>
  );
}
