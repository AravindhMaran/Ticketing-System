import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";

interface DialogProps {
  title: string;
  /** Leave out to make a popup that cannot be dismissed. */
  onClose?: () => void;
  /** Opens as a panel on the right, for reading details. */
  side?: boolean;
  children: ReactNode;
}

/**
 * The one popup used across the app. The browser's own modal dialog keeps the
 * keyboard and mouse inside it. Mark the first field with data-autofocus.
 */
export function Dialog({ title, onClose, side = false, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Escape is handled here so the parent decides whether the popup closes
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        onClose?.();
      }}
      onCancel={(e) => e.preventDefault()}
      // If the browser closes it anyway, open it again while it is still needed
      onClose={() => {
        const dialog = ref.current;
        if (dialog?.isConnected && !dialog.open) dialog.showModal();
      }}
      // Only the details panel closes on an outside click, so typed text is safe
      onClick={(e) => {
        if (side && e.target === e.currentTarget) onClose?.();
      }}
      className={`bg-white text-ink shadow-2xl backdrop:bg-petrol-900/50 ${
        side
          ? "mr-0 ml-auto h-dvh max-h-none w-130 max-w-none"
          : "m-auto w-130 max-w-none rounded-lg"
      }`}
    >
      <div className="p-7">
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-xl font-bold wrap-anywhere">
            {title}
          </h2>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mt-1 -mr-2 rounded-md p-2 text-muted hover:bg-mist hover:text-ink"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                aria-hidden="true"
                className="size-5"
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  );
}
