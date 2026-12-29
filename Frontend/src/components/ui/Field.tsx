import type { ReactNode } from "react";

export const inputClass =
  "w-full rounded-md border border-[#9fb0b3] bg-white px-3 text-sm text-ink placeholder:text-[#6f8287] focus:border-petrol-600 focus:outline-2 focus:outline-offset-0 focus:outline-petrol-200 disabled:bg-mist";

export function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}

/** A required multi-line answer with a character count. */
export function LongTextField({
  id,
  label,
  value,
  onChange,
  maxLength,
  placeholder,
  autoFocus = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  return (
    <Field id={id} label={label}>
      <textarea
        id={id}
        required
        rows={6}
        maxLength={maxLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        data-autofocus={autoFocus || undefined}
        className={`${inputClass} block resize-y py-2.5 leading-relaxed`}
      />
      <p className="mt-1.5 text-right text-sm text-muted">
        {value.length} / {maxLength}
      </p>
    </Field>
  );
}
