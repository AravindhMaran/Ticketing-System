import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../lib/apiClient";
import type { SupportAssignedTicketsResponse } from "../../types/ticket.types";

/** The active ticket and history, shared by both Support tabs. */
export function useSupportTickets() {
  return useQuery<SupportAssignedTicketsResponse>({
    queryKey: ["supportTickets"],
    queryFn: () =>
      apiClient.get<SupportAssignedTicketsResponse>("/tickets/assigned"),
    refetchInterval: 30_000,
  });
}
