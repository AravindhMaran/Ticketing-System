import type { ComponentProps, ReactNode } from "react";

export function Table({
  headings,
  children,
}: {
  /** An empty string leaves the heading blank, for a column of actions. */
  headings: string[];
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-muted">
          <tr>
            {headings.map((heading, index) => (
              <th key={index} scope="col" className="px-4 py-3 font-medium whitespace-nowrap">
                {heading || <span className="sr-only">Actions</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ className = "", ...props }: ComponentProps<"td">) {
  return <td className={`px-4 py-4 align-top ${className}`} {...props} />;
}

/** Shown in place of a table while loading, on an error, or when empty. */
export function TableMessage({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-line bg-white px-6 py-16 text-center">
      <p className="font-semibold">{title}</p>
      {children && <p className="mt-1 text-sm text-muted">{children}</p>}
    </div>
  );
}
