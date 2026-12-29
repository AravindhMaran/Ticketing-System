import type { ReactNode } from "react";

export function PageHeader({
  title,
  children,
}: {
  title: string;
  /** Shown on the right, such as the page's main button. */
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex min-h-10 items-center justify-between gap-6">
      <h1 className="text-2xl font-bold">{title}</h1>
      {children}
    </div>
  );
}
