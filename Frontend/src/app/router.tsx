import { createBrowserRouter, Navigate } from "react-router";
import { LoginPage } from "../features/auth/LoginPage";
import { RegisterModalPage } from "../features/auth/RegisterModalPage";
import { PendingApprovalPage } from "../features/auth/PendingApprovalPage";
import { AccessDeniedPage } from "../features/auth/AccessDeniedPage";
import { useCurrentUser } from "../features/auth/useCurrentUser";
import { AdminLayout } from "../features/admin/AdminLayout";
import { OverdueTicketsPage } from "../features/admin/OverdueTicketsPage";
import { UsersPage } from "../features/admin/UsersPage";
import { EmployeePage } from "../features/employee/EmployeePage";
import { ActiveTicketPage } from "../features/support/ActiveTicketPage";
import { HistoryPage } from "../features/support/HistoryPage";
import { SupportLayout } from "../features/support/SupportLayout";

function DashboardRedirect() {
  const { data: user, isLoading, isError } = useCurrentUser();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center text-muted">
        Loading your workspace...
      </div>
    );
  }

  if (isError || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role_name === "Admin") return <Navigate to="/admin" replace />;
  if (user.role_name === "Support") return <Navigate to="/support" replace />;
  return <Navigate to="/employee" replace />;
}

function RoleGuard({
  allowedRole,
  children,
}: {
  allowedRole: string;
  children: React.ReactNode;
}) {
  const { data: user, isLoading, isError } = useCurrentUser();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center text-muted">
        Verifying access...
      </div>
    );
  }

  if (isError || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role_name !== allowedRole) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

export const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/login" replace /> },
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterModalPage /> },
  { path: "/pending-approval", element: <PendingApprovalPage /> },
  { path: "/access-denied", element: <AccessDeniedPage /> },
  { path: "/dashboard", element: <DashboardRedirect /> },
  {
    path: "/admin",
    element: (
      <RoleGuard allowedRole="Admin">
        <AdminLayout />
      </RoleGuard>
    ),
    children: [
      { index: true, element: <UsersPage /> },
      { path: "overdue", element: <OverdueTicketsPage /> },
    ],
  },
  {
    path: "/support",
    element: (
      <RoleGuard allowedRole="Support">
        <SupportLayout />
      </RoleGuard>
    ),
    children: [
      { index: true, element: <ActiveTicketPage /> },
      { path: "history", element: <HistoryPage /> },
    ],
  },
  {
    path: "/employee",
    element: (
      <RoleGuard allowedRole="Employee">
        <EmployeePage />
      </RoleGuard>
    ),
  },
]);
