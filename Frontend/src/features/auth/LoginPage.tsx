import { useSearchParams } from "react-router";
import { AuthLayout } from "../../components/AuthLayout";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const oauthError = searchParams.get("error");

  const handleGoogleLogin = () => {
    window.location.href = "/api/v1/auth/google/login";
  };

  return (
    <AuthLayout>
      <h1 className="text-3xl font-bold">Sign in</h1>
      <p className="mt-2 text-muted">
        Use your company Google account. If you're new, you'll be asked for your
        employee ID next.
      </p>

      {oauthError && (
        <div className="mt-6">
          <Notice tone="error">
            Google sign-in failed ({oauthError}). Please try again.
          </Notice>
        </div>
      )}

      <Button onClick={handleGoogleLogin} className="mt-8 w-full">
        Sign in with Google
      </Button>
    </AuthLayout>
  );
}
