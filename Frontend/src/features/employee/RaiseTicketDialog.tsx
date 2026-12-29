import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Field, LongTextField, inputClass } from "../../components/ui/Field";
import { Notice } from "../../components/ui/Notice";
import { ApiError, apiClient } from "../../lib/apiClient";
import type { Category, EmployeeTicket } from "../../types/ticket.types";

export function RaiseTicketDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (ticket: EmployeeTicket) => void;
}) {
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState<File | null>(null);

  const categoriesQuery = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: () => apiClient.get<Category[]>("/categories"),
  });

  const createMutation = useMutation<EmployeeTicket, ApiError, FormData>({
    mutationFn: (formData) =>
      apiClient.post<EmployeeTicket>("/tickets", formData),
    onSuccess: (ticket) => {
      queryClient.invalidateQueries({ queryKey: ["myTickets"] });
      onCreated(ticket);
    },
  });

  const isComplete = subject.trim() && categoryId && description.trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isComplete || createMutation.isPending) return;

    const formData = new FormData();
    formData.append("subject", subject.trim());
    formData.append("description", description.trim());
    formData.append("category_id", categoryId);
    if (image) formData.append("image", image);
    createMutation.mutate(formData);
  };

  const close = () => {
    if (!createMutation.isPending) onClose();
  };

  return (
    <Dialog title="Raise a ticket" onClose={close}>
      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        {createMutation.isError && (
          <Notice tone="error">{createMutation.error.message}</Notice>
        )}
        {categoriesQuery.isError && (
          <Notice tone="error">
            Categories could not be loaded. Close this and try again.
          </Notice>
        )}

        <Field id="ticket-subject" label="Subject">
          <input
            id="ticket-subject"
            type="text"
            required
            data-autofocus
            maxLength={100}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Laptop won't start"
            className={`${inputClass} h-10`}
          />
        </Field>

        <Field id="ticket-category" label="Category">
          <select
            id="ticket-category"
            required
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={categoriesQuery.isLoading}
            className={`${inputClass} h-10`}
          >
            <option value="">
              {categoriesQuery.isLoading
                ? "Loading categories..."
                : "Select a category"}
            </option>
            {categoriesQuery.data?.map((category) => (
              <option key={category.category_id} value={category.category_id}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>

        <LongTextField
          id="ticket-description"
          label="Description"
          value={description}
          onChange={setDescription}
          maxLength={1000}
          placeholder="What happened, and what have you tried?"
        />

        <Field
          id="ticket-image"
          label="Image (optional)"
          hint="JPEG, PNG or WebP, up to 5 MB"
        >
          <input
            id="ticket-image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setImage(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-muted file:mr-3 file:h-8 file:cursor-pointer file:rounded-md file:border file:border-solid file:border-line file:bg-white file:px-3 file:text-sm file:font-semibold file:text-ink hover:file:bg-mist"
          />
        </Field>

        <div className="flex justify-end gap-3 pt-2">
          <Button
            variant="secondary"
            onClick={close}
            disabled={createMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!isComplete || createMutation.isPending}
          >
            {createMutation.isPending ? "Raising..." : "Raise ticket"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
