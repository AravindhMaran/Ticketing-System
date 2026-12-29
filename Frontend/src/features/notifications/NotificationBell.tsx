import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiClient } from "../../lib/apiClient";
import type {
  NotificationItem,
  NotificationListResponse,
  NotificationReadAllResponse,
} from "../../types/notification.types";

const POLL_INTERVAL_MS = 30_000;

export function NotificationBell() {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const latestIdRef = useRef<number | null>(null);

  // Polls in the background so new notifications appear without a page refresh.
  // Polling pauses while the tab is hidden and catches up when it is opened again.
  const { data, isLoading, isError } = useQuery<NotificationListResponse>({
    queryKey: ["notifications"],
    queryFn: () => apiClient.get<NotificationListResponse>("/notifications"),
    refetchInterval: POLL_INTERVAL_MS,
    refetchOnWindowFocus: "always",
  });

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unread_count ?? 0;

  // When something new arrives, refresh the page's list so it matches the bell.
  // Only the list on screen is refetched, so this is safe for every role.
  useEffect(() => {
    if (!data) return;
    const latestId = data.notifications[0]?.notification_id ?? 0;
    if (latestIdRef.current !== null && latestId > latestIdRef.current) {
      queryClient.invalidateQueries({ queryKey: ["adminUsers"] });
      queryClient.invalidateQueries({ queryKey: ["overdueTickets"] });
      queryClient.invalidateQueries({ queryKey: ["myTickets"] });
      queryClient.invalidateQueries({ queryKey: ["supportTickets"] });
    }
    latestIdRef.current = latestId;
  }, [data, queryClient]);

  // Close the dropdown on an outside click or Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const refreshNotifications = () =>
    queryClient.invalidateQueries({ queryKey: ["notifications"] });

  const markReadMutation = useMutation<NotificationItem, ApiError, number>({
    mutationFn: (notificationId) =>
      apiClient.patch<NotificationItem>(
        `/notifications/${notificationId}/read`
      ),
    onSuccess: refreshNotifications,
  });

  const markAllReadMutation = useMutation<
    NotificationReadAllResponse,
    ApiError,
    void
  >({
    mutationFn: () =>
      apiClient.patch<NotificationReadAllResponse>("/notifications/read-all"),
    onSuccess: refreshNotifications,
  });

  const isUpdating = markReadMutation.isPending || markAllReadMutation.isPending;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={isOpen}
        className="relative rounded-lg p-2 text-gray-600 hover:bg-gray-100"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="h-5 w-5"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-red-600 px-1 text-center text-xs font-semibold leading-5 text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-gray-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
            <h2 className="text-sm font-bold text-gray-900">Notifications</h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllReadMutation.mutate()}
                disabled={isUpdating}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 disabled:opacity-50"
              >
                Mark all as read
              </button>
            )}
          </div>

          {(markReadMutation.isError || markAllReadMutation.isError) && (
            <p className="bg-red-50 px-4 py-2 text-xs text-red-700">
              Could not update notifications. Please try again.
            </p>
          )}

          <div className="max-h-96 overflow-y-auto">
            {isLoading ? (
              <p className="px-4 py-6 text-center text-sm text-gray-500">
                Loading notifications...
              </p>
            ) : isError && !data ? (
              <p className="px-4 py-6 text-center text-sm text-red-700">
                Could not load notifications.
              </p>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-gray-500">
                No notifications yet.
              </p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {notifications.map((n) => (
                  <li
                    key={n.notification_id}
                    className={`px-4 py-3 ${n.is_read ? "" : "bg-blue-50"}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold text-gray-900">
                        {n.title}
                      </p>
                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={() => markReadMutation.mutate(n.notification_id)}
                          disabled={isUpdating}
                          className="shrink-0 text-xs font-medium text-blue-600 hover:text-blue-800 disabled:opacity-50"
                        >
                          Mark as read
                        </button>
                      )}
                    </div>
                    <p className="mt-0.5 break-words text-sm text-gray-600">
                      {n.message}
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
