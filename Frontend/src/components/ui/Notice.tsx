import type { ReactNode } from "react";

const TONES = {
  success: "bg-leaf-50 text-leaf-800",
  error: "bg-brick-50 text-brick-700",
  warning: "bg-marigold-50 text-marigold-800",
};

export function Notice({
  tone,
  children,
}: {
  tone: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-md px-4 py-3 text-sm font-medium wrap-anywhere ${TONES[tone]}`}
    >
      {children}
    </div>
  );
}
