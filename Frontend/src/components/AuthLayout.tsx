import type { ReactNode } from "react";
import { Logo } from "./Logo";

/** Shared by every screen shown before the dashboard. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-[5fr_7fr]">
      <aside className="flex flex-col justify-between bg-petrol-900 p-12 text-white">
        <Logo />
        <p className="max-w-sm text-4xl leading-tight font-bold">
          Report a problem.
          <br />
          See who's fixing it.
        </p>
        <p className="text-sm text-petrol-200">
          For employees and the support team
        </p>
      </aside>
      <main className="flex items-center bg-white px-24">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
