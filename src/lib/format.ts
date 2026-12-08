const LABELS: Record<string, string> = {
  year: "saal",
  month: "mahina",
  week: "hafta",
  day: "din",
  hour: "ghanta",
  minute: "min",
};

/** Compact Hinglish timestamps for submission rows and paper lists. */
export function timeAgo(input: string | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const units: [string, number][] = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["week", 60 * 60 * 24 * 7],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) {
      return `${Math.max(1, Math.round(Math.abs(seconds) / size))} ${LABELS[unit]} pehle`;
    }
  }
  return "abhi";
}

export function shortDate(input: string | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
