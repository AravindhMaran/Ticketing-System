export function formatUtcTimestamp(isoString: string | null): string {
  if (!isoString) return "—";
  // Backend SQLite datetimes are UTC without a trailing 'Z'
  const normalized = isoString.endsWith("Z") ? isoString : `${isoString}Z`;
  return new Date(normalized).toLocaleString();
}
