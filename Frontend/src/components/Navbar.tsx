import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { NotificationBell } from "../features/notifications/NotificationBell";
import { apiClient } from "../lib/apiClient";
import type { User } from "../types/auth.types";

export function Navbar({ user }: { user: User }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const logoutMutation = useMutation({
    mutationFn: () => apiClient.post("/auth/logout"),
    onSuccess: () => {
      queryClient.clear();
      navigate("/login", { replace: true });
    },
  });

  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="text-lg font-bold text-gray-900">
            Ticketing System
          </span>
          <span className="rounded-full bg-blue-100 px-3 py-0.5 text-xs font-semibold text-blue-800">
            {user.role_name}
          </span>
        </div>

        <div className="flex items-center gap-4">
          {user.role_name === "Admin" && <NotificationBell />}
          <div className="text-right text-sm">
            <p className="font-medium text-gray-900">{user.name}</p>
            <p className="text-xs text-gray-500">
              {user.employee_id} • {user.email}
            </p>
          </div>
          <button
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
          >
            {logoutMutation.isPending ? "Signing out..." : "Sign out"}
          </button>
          {logoutMutation.isError && (
            <p className="text-xs text-red-600">
              Sign out failed. Please try again.
            </p>
          )}
        </div>
      </div>
    </header>
  );
}
