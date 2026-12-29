export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-lg font-bold text-white">
      <svg viewBox="0 0 28 20" aria-hidden="true" className="h-5 text-marigold-400">
        <path
          fill="currentColor"
          d="M2 0h24a2 2 0 0 1 2 2v5a3 3 0 0 0 0 6v5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-5a3 3 0 0 0 0-6V2a2 2 0 0 1 2-2Z"
        />
        <path
          stroke="var(--color-petrol-900)"
          strokeWidth="2"
          strokeDasharray="2.5 2.5"
          d="M10 1.5v17"
        />
      </svg>
      Ticketing System
    </span>
  );
}
