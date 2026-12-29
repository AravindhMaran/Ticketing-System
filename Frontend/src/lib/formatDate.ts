// Backend SQLite datetimes are UTC, sometimes without a trailing 'Z'
function parseUtc(isoString: string): Date {
  return new Date(isoString.endsWith("Z") ? isoString : `${isoString}Z`);
}

export function formatUtcTimestamp(isoString: string | null): string {
  if (!isoString) return "—";
  return parseUtc(isoString).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** Time between now and the deadline, for example "2 h 15 min". */
export function formatTimeFromNow(isoString: string, now: number): string {
  const minutes = Math.floor(
    Math.abs(parseUtc(isoString).getTime() - now) / 60_000
  );
  if (minutes < 1) return "under 1 min";

  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return hours > 0 ? `${days} d ${hours} h` : `${days} d`;
  if (hours > 0) {
    return minutes % 60 > 0 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
  }
  return `${minutes} min`;
}

export function isPast(isoString: string, now: number): boolean {
  return parseUtc(isoString).getTime() < now;
}
