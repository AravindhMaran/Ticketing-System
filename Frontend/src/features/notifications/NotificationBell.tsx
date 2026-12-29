import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiClient } from "../../lib/apiClient";
import { formatUtcTimestamp } from "../../lib/formatDate";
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
        className="relative rounded-md p-2 hover:bg-petrol-700 focus-visible:outline-white"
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
          <span className="absolute -top-0.5 -right-1 min-w-5 rounded-full bg-marigold-400 px-1 text-center text-xs leading-5 font-bold text-petrol-900">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 z-40 mt-3 w-96 overflow-hidden rounded-lg border border-line bg-white text-ink shadow-xl">
          <div className="flex items-center justify-between min-h-12 border-b border-line px-4 py-3">
            <h2 className="font-bold">Notifications</h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllReadMutation.mutate()}
                disabled={isUpdating}
                className="text-sm font-semibold text-petrol-600 hover:text-petrol-900 disabled:opacity-50"
              >
                Mark all as read
              </button>
            )}
          </div>

          {(markReadMutation.isError || markAllReadMutation.isError) && (
            <p className="bg-brick-50 px-4 py-2 text-sm text-brick-700">
              Could not update notifications. Please try again.
            </p>
          )}

          <div className="max-h-96 overflow-y-auto">
            {isLoading ? (
              <p className="px-4 py-10 text-center text-sm text-muted">
                Loading notifications...
              </p>
            ) : isError && !data ? (
              <p className="px-4 py-10 text-center text-sm text-brick-700">
                Could not load notifications.
              </p>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-muted">
                No notifications yet.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {notifications.map((n) => (
                  <li
                    key={n.notification_id}
                    className={`px-4 py-3 ${n.is_read ? "" : "bg-petrol-50"}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold">
                        {n.title}
                      </p>
                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={() => markReadMutation.mutate(n.notification_id)}
                          disabled={isUpdating}
                          className="shrink-0 text-sm font-semibold text-petrol-600 hover:text-petrol-900 disabled:opacity-50"
                        >
                          Mark as read
                        </button>
                      )}
                    </div>
                    <p className="mt-0.5 text-sm text-muted wrap-anywhere">
                      {n.message}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {formatUtcTimestamp(n.created_at)}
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
