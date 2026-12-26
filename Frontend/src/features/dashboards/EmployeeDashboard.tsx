import { useQuery } from "@tanstack/react-query";
import { Navbar } from "../../components/Navbar";
import { apiClient } from "../../lib/apiClient";
import type { User } from "../../types/auth.types";

export function EmployeeDashboard() {
  const { data: user } = useQuery<User>({
    queryKey: ["currentUser"],
    queryFn: () => apiClient.get<User>("/auth/me"),
  });

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar user={user} />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">
            Employee Dashboard
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Welcome, {user.name}. Raise new support requests and track your
            submitted tickets here.
          </p>
        </div>
      </main>
    </div>
  );
}
