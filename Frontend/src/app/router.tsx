import { createBrowserRouter, Navigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../lib/apiClient";
import type { User } from "../types/auth.types";

import { LoginPage } from "../features/auth/LoginPage";
import { RegisterModalPage } from "../features/auth/RegisterModalPage";
import { PendingApprovalPage } from "../features/auth/PendingApprovalPage";
import { AccessDeniedPage } from "../features/auth/AccessDeniedPage";
import { AdminDashboard } from "../features/dashboards/AdminDashboard";
import { SupportDashboard } from "../features/dashboards/SupportDashboard";
import { EmployeeDashboard } from "../features/dashboards/EmployeeDashboard";

function useCurrentUser() {
  return useQuery<User>({
    queryKey: ["currentUser"],
    queryFn: () => apiClient.get<User>("/auth/me"),
    retry: false,
  });
}

function DashboardRedirect() {
  const { data: user, isLoading, isError } = useCurrentUser();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center text-gray-600">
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
      <div className="flex h-screen items-center justify-center text-gray-600">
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
        <AdminDashboard />
      </RoleGuard>
    ),
  },
  {
    path: "/support",
    element: (
      <RoleGuard allowedRole="Support">
        <SupportDashboard />
      </RoleGuard>
    ),
  },
  {
    path: "/employee",
    element: (
      <RoleGuard allowedRole="Employee">
        <EmployeeDashboard />
      </RoleGuard>
    ),
  },
]);
