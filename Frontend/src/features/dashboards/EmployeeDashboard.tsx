import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Navbar } from "../../components/Navbar";
import { ApiError, apiClient } from "../../lib/apiClient";
import { formatUtcTimestamp } from "../../lib/formatDate";
import type { User } from "../../types/auth.types";
import type {
  Category,
  EmployeeTicket,
  TicketStatus,
} from "../../types/ticket.types";

const STATUS_BADGE_STYLES: Record<TicketStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  ASSIGNED: "bg-blue-100 text-blue-800 border-blue-200",
  RESOLVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

export function EmployeeDashboard() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const { data: user } = useQuery<User>({
    queryKey: ["currentUser"],
    queryFn: () => apiClient.get<User>("/auth/me"),
  });

  const { data: categories = [], isLoading: isLoadingCategories } = useQuery<
    Category[]
  >({
    queryKey: ["categories"],
    queryFn: () => apiClient.get<Category[]>("/categories"),
  });

  const {
    data: tickets = [],
    isLoading: isLoadingTickets,
    isError: isTicketsError,
  } = useQuery<EmployeeTicket[]>({
    queryKey: ["myTickets"],
    queryFn: () => apiClient.get<EmployeeTicket[]>("/tickets/my"),
  });

  const createTicketMutation = useMutation({
    mutationFn: (formData: FormData) =>
      apiClient.post<EmployeeTicket>("/tickets", formData),
    onSuccess: (createdTicket) => {
      setSubject("");
      setDescription("");
      setCategoryId("");
      setImageFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setFormError(null);
      setSuccessMessage(
        createdTicket.status === "ASSIGNED"
          ? `Ticket #${createdTicket.ticket_id} submitted and immediately assigned to a support engineer.`
          : `Ticket #${createdTicket.ticket_id} submitted and queued for the next available support engineer.`
      );
      queryClient.invalidateQueries({ queryKey: ["myTickets"] });
    },
    onError: (err) => {
      setSuccessMessage(null);
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError("Failed to submit ticket. Please try again.");
      }
    },
  });

  if (!user) return null;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    if (!subject.trim()) {
      setFormError("Please enter a subject.");
      return;
    }
    if (!categoryId) {
      setFormError("Please select a category.");
      return;
    }
    if (!description.trim()) {
      setFormError("Please describe your issue.");
      return;
    }

    const formData = new FormData();
    formData.append("subject", subject.trim());
    formData.append("description", description.trim());
    formData.append("category_id", categoryId);
    if (imageFile) {
      formData.append("image", imageFile);
    }

    createTicketMutation.mutate(formData);
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar user={user} />

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        {/* Header */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">
            Employee Dashboard
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Welcome, {user.name}. Raise new support requests and track your
            submitted tickets below.
          </p>
        </div>

        {/* Raise a Ticket Form */}
        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">
            Raise a Ticket
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Provide clear details so our support team can resolve your issue
            quickly.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {formError}
              </div>
            )}

            {successMessage && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                {successMessage}
              </div>
            )}

            <div className="grid grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="ticket-subject"
                  className="block text-sm font-medium text-gray-700"
                >
                  Subject <span className="text-red-500">*</span>
                </label>
                <input
                  id="ticket-subject"
                  type="text"
                  maxLength={100}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Brief summary of the issue"
                  className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <p className="mt-1 text-xs text-gray-400">
                  {subject.length}/100 characters
                </p>
              </div>

              <div>
                <label
                  htmlFor="ticket-category"
                  className="block text-sm font-medium text-gray-700"
                >
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  id="ticket-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  disabled={isLoadingCategories}
                  className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100"
                >
                  <option value="">
                    {isLoadingCategories
                      ? "Loading categories..."
                      : "Select a category"}
                  </option>
                  {categories.map((cat) => (
                    <option key={cat.category_id} value={cat.category_id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="ticket-description"
                className="block text-sm font-medium text-gray-700"
              >
                Description <span className="text-red-500">*</span>
              </label>
              <textarea
                id="ticket-description"
                rows={4}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what happened, steps to reproduce, or error messages..."
                className="mt-1.5 w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <p className="mt-1 text-xs text-gray-400">
                {description.length}/1000 characters
              </p>
            </div>

            <div>
              <label
                htmlFor="ticket-image"
                className="block text-sm font-medium text-gray-700"
              >
                Screenshot / Attachment{" "}
                <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <input
                ref={fileInputRef}
                id="ticket-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                className="mt-1.5 block w-full text-sm text-gray-600 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-blue-700 hover:file:bg-blue-100"
              />
              <p className="mt-1 text-xs text-gray-400">
                JPEG, PNG, or WebP up to 5 MB.
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={createTicketMutation.isPending}
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {createTicketMutation.isPending
                  ? "Submitting..."
                  : "Submit Ticket"}
              </button>
            </div>
          </form>
        </section>

        {/* My Tickets List */}
        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                My Tickets
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Track the status of all tickets you have raised.
              </p>
            </div>
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
              {tickets.length} {tickets.length === 1 ? "ticket" : "tickets"}
            </span>
          </div>

          {isLoadingTickets ? (
            <p className="mt-6 text-sm text-gray-500">
              Loading your tickets...
            </p>
          ) : isTicketsError ? (
            <div className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              Unable to load your tickets right now. Please refresh the page.
            </div>
          ) : tickets.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-gray-300 p-8 text-center">
              <p className="text-sm font-medium text-gray-900">
                No tickets raised yet
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Use the form above whenever you need help from the support team.
              </p>
            </div>
          ) : (
            <div className="mt-6 divide-y divide-gray-200">
              {tickets.map((ticket) => (
                <div
                  key={ticket.ticket_id}
                  className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-gray-500">
                        #{ticket.ticket_id}
                      </span>
                      <h3 className="text-base font-semibold text-gray-900">
                        {ticket.subject}
                      </h3>
                      <span className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                        {ticket.category_name}
                      </span>
                    </div>

                    <p className="text-sm text-gray-600">
                      {ticket.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-gray-500">
                      <span>
                        Created: {formatUtcTimestamp(ticket.created_at)}
                      </span>
                      {ticket.assigned_at && (
                        <span>
                          Assigned: {formatUtcTimestamp(ticket.assigned_at)}
                        </span>
                      )}
                      {ticket.assignee_name && (
                        <span className="break-all">
                          Assigned to:{" "}
                          <span className="font-medium text-gray-700">
                            {ticket.assignee_name}
                          </span>{" "}
                          ({ticket.assignee_email})
                        </span>
                      )}
                      {ticket.resolved_at && (
                        <span>
                          Resolved: {formatUtcTimestamp(ticket.resolved_at)}
                        </span>
                      )}
                      {ticket.has_image && (
                        <a
                          href={`/api/v1/tickets/${ticket.ticket_id}/image`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-blue-600 hover:text-blue-700 hover:underline"
                        >
                          View Attachment
                        </a>
                      )}
                    </div>

                    {ticket.resolution_comment && (
                      <details className="pt-1">
                        <summary className="w-fit cursor-pointer text-xs font-medium text-blue-600 hover:text-blue-700">
                          Resolution comment
                        </summary>
                        <p className="mt-2 whitespace-pre-line rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700 [overflow-wrap:anywhere]">
                          {ticket.resolution_comment}
                        </p>
                      </details>
                    )}
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      STATUS_BADGE_STYLES[ticket.status]
                    }`}
                  >
                    {ticket.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
