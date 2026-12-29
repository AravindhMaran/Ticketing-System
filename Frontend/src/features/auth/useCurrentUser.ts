import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../lib/apiClient";
import type { User } from "../../types/auth.types";

export function useCurrentUser() {
  return useQuery<User>({
    queryKey: ["currentUser"],
    queryFn: () => apiClient.get<User>("/auth/me"),
    retry: false,
  });
}
