import { Link } from "react-router";
import { AuthLayout } from "../../components/AuthLayout";
import { buttonClass } from "../../components/ui/Button";
import { StatusBadge } from "../../components/ui/StatusBadge";

export function PendingApprovalPage() {
  return (
    <AuthLayout>
      <StatusBadge status="PENDING" />
      <h1 className="mt-4 text-3xl font-bold">Waiting for admin approval</h1>
      <p className="mt-2 text-muted">
        Your registration is saved. You'll get an email once an administrator
        approves it, and then you can sign in.
      </p>
      <Link
        to="/login"
        className={`${buttonClass({ variant: "secondary" })} mt-8`}
      >
        Back to sign in
      </Link>
    </AuthLayout>
  );
}
