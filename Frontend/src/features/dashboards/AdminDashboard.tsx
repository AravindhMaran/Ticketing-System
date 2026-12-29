import { useQuery } from "@tanstack/react-query";
import { Navbar } from "../../components/Navbar";
import { apiClient } from "../../lib/apiClient";
import type { User } from "../../types/auth.types";
import { OverdueTicketsTable } from "../admin/OverdueTicketsTable";
import { UserApprovalTable } from "../admin/UserApprovalTable";

export function AdminDashboard() {
  const { data: user } = useQuery<User>({
    queryKey: ["currentUser"],
    queryFn: () => apiClient.get<User>("/auth/me"),
  });

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar user={user} />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="mb-6 text-2xl font-bold text-gray-900">
          Admin Dashboard
        </h1>
        <div className="space-y-8">
          <UserApprovalTable />
          <OverdueTicketsTable />
        </div>
      </main>
    </div>
  );
}
