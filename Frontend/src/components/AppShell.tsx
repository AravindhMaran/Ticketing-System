import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { useCurrentUser } from "../features/auth/useCurrentUser";
import { useLogout } from "../features/auth/useLogout";
import { NotificationBell } from "../features/notifications/NotificationBell";
import { Logo } from "./Logo";

interface Tab {
  to: string;
  label: string;
}

/** Top bar and page area shared by every signed-in screen. */
export function AppShell({
  tabs = [],
  children,
}: {
  tabs?: Tab[];
  children: ReactNode;
}) {
  const { data: user } = useCurrentUser();
  const logoutMutation = useLogout();

  if (!user) return null;

  return (
    <div className="min-h-screen">
      <header className="bg-petrol-900 text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-10 px-6">
          <Logo />

          <nav aria-label="Main" className="flex h-full gap-1">
            {tabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end
                className={({ isActive }) =>
                  `flex items-center border-b-3 px-3 pt-0.75 text-sm font-semibold focus-visible:-outline-offset-4 focus-visible:outline-white ${
                    isActive
                      ? "border-marigold-400 text-white"
                      : "border-transparent text-petrol-200 hover:text-white"
                  }`
                }
              >
                {tab.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-5">
            <NotificationBell />
            <div className="text-right text-sm leading-snug" title={user.email}>
              <p className="font-semibold">{user.name}</p>
              <p className="text-petrol-200">
                {user.role_name}, {user.employee_id}
              </p>
            </div>
            <button
              type="button"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              className="rounded-md border border-petrol-200/40 px-3 py-1.5 text-sm font-semibold hover:bg-petrol-700 focus-visible:outline-white disabled:opacity-50"
            >
              {logoutMutation.isPending ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </div>
      </header>

      {logoutMutation.isError && (
        <p role="alert" className="bg-brick-50 py-2 text-center text-sm font-medium text-brick-700">
          Sign out failed. Please try again.
        </p>
      )}

      <main className="mx-auto max-w-6xl px-6 py-9">{children}</main>
    </div>
  );
}
