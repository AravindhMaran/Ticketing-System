import type { ReactNode } from "react";
import { Dialog } from "../../components/ui/Dialog";

interface TicketDrawerProps {
  ticketId: number;
  subject: string;
  badges: ReactNode;
  /** Short facts, such as who raised it. Empty ones are left out. */
  facts: { label: string; value: ReactNode }[];
  /** Long texts, such as comments. Empty ones are left out. */
  texts: { label: string; value: string | null }[];
  hasImage?: boolean;
  onClose: () => void;
}

/** Side panel with everything about one ticket. */
export function TicketDrawer({
  ticketId,
  subject,
  badges,
  facts,
  texts,
  hasImage = false,
  onClose,
}: TicketDrawerProps) {
  return (
    <Dialog side title={subject} onClose={onClose}>
      <div className="mt-3 flex items-center gap-2 text-sm">
        <span className="mr-1 font-semibold text-muted">
          #{ticketId}
        </span>
        {badges}
      </div>

      <dl className="mt-6 grid grid-cols-[9rem_1fr] gap-y-3 border-y border-line py-5 text-sm">
        {facts
          .filter((fact) => fact.value)
          .map((fact) => (
            <div key={fact.label} className="contents">
              <dt className="text-muted">{fact.label}</dt>
              <dd className="font-medium wrap-anywhere">{fact.value}</dd>
            </div>
          ))}
      </dl>

      {texts
        .filter((text) => text.value)
        .map((text) => (
          <section key={text.label} className="mt-6">
            <h3 className="text-sm font-semibold">{text.label}</h3>
            <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line wrap-anywhere">
              {text.value}
            </p>
          </section>
        ))}

      {hasImage && (
        <section className="mt-6">
          <h3 className="text-sm font-semibold">Image</h3>
          <TicketImage ticketId={ticketId} />
        </section>
      )}
    </Dialog>
  );
}

export function TicketImage({ ticketId }: { ticketId: number }) {
  const url = `/api/v1/tickets/${ticketId}/image`;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="mt-2 inline-block overflow-hidden rounded-md border border-line"
    >
      <img
        src={url}
        alt={`Attached to ticket #${ticketId}. Opens full size.`}
        className="max-h-64 w-auto object-contain"
      />
    </a>
  );
}

export function Person({ name, email }: { name: string; email: string | null }) {
  return (
    <>
      <span className="block font-medium">{name}</span>
      {email && <span className="block font-normal text-muted">{email}</span>}
    </>
  );
}

/** The ticket's name in a table. Opens its details. */
export function TicketLink({
  ticketId,
  subject,
  category,
  onOpen,
}: {
  ticketId: number;
  subject: string;
  category: string;
  onOpen: () => void;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onOpen}
        className="text-left font-semibold text-petrol-600 wrap-anywhere hover:text-petrol-900 hover:underline"
      >
        {subject}
      </button>
      <span className="mt-0.5 block text-muted">
        #{ticketId}, {category}
      </span>
    </>
  );
}
