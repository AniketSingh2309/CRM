// Pure, client-safe period metadata for the executive portal.
// No server-only imports, so both client and server modules may use it.

/** Time windows offered by the executive portal. */
export type ExecPeriod = "daily" | "weekly" | "monthly" | "quarterly" | "yearly";

export const EXEC_PERIODS: { key: ExecPeriod; label: string; blurb: string }[] = [
  { key: "daily", label: "Today", blurb: "since midnight" },
  { key: "weekly", label: "This week", blurb: "since Monday" },
  { key: "monthly", label: "This month", blurb: "month to date" },
  { key: "quarterly", label: "This quarter", blurb: "quarter to date" },
  { key: "yearly", label: "This year", blurb: "year to date" },
];

export function isExecPeriod(v: unknown): v is ExecPeriod {
  return v === "daily" || v === "weekly" || v === "monthly" || v === "quarterly" || v === "yearly";
}

/** Start of the given period in server-local time (matches lib/queries/team.ts). */
export function periodStart(period: ExecPeriod, now = new Date()): Date {
  switch (period) {
    case "daily": {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      return d;
    }
    case "weekly": {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      const dow = (d.getDay() + 6) % 7; // Monday = 0
      d.setDate(d.getDate() - dow);
      return d;
    }
    case "monthly":
      return new Date(now.getFullYear(), now.getMonth(), 1);
    case "quarterly": {
      const q = Math.floor(now.getMonth() / 3) * 3;
      return new Date(now.getFullYear(), q, 1);
    }
    case "yearly":
      return new Date(now.getFullYear(), 0, 1);
  }
}
