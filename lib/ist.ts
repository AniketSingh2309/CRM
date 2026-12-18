import { formatInTimeZone, toZonedTime, fromZonedTime } from "date-fns-tz";

export const APP_TZ = process.env.APP_TIMEZONE || "Asia/Kolkata";

/** Format a UTC date in IST. */
export function formatIST(date: Date | string | null | undefined, fmt = "dd MMM yyyy, HH:mm") {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, APP_TZ, fmt);
}

export function formatISTDate(date: Date | string | null | undefined) {
  return formatIST(date, "dd MMM yyyy");
}

export function formatISTTime(date: Date | string | null | undefined) {
  return formatIST(date, "HH:mm");
}

/** Interpret a wall-clock value entered in IST as a UTC instant. */
export function istToUtc(wallClock: string | Date): Date {
  return fromZonedTime(wallClock, APP_TZ);
}

/** Convert a UTC instant to an IST-zoned Date (for display math). */
export function utcToIst(date: Date): Date {
  return toZonedTime(date, APP_TZ);
}

/** value for <input type="datetime-local"> showing IST wall-clock. */
export function toLocalInputValue(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, APP_TZ, "yyyy-MM-dd'T'HH:mm");
}

/** Activity state from a due date (compared in IST calendar days). */
export type ActivityState = "overdue" | "today" | "planned" | "none";

export function activityState(due: Date | string | null | undefined): ActivityState {
  if (!due) return "none";
  const d = typeof due === "string" ? new Date(due) : due;
  const dueDay = formatInTimeZone(d, APP_TZ, "yyyy-MM-dd");
  const todayDay = formatInTimeZone(new Date(), APP_TZ, "yyyy-MM-dd");
  if (dueDay < todayDay) return "overdue";
  if (dueDay === todayDay) return "today";
  return "planned";
}

export const ACTIVITY_STATE_COLOR: Record<ActivityState, string> = {
  overdue: "#D44C59",
  today: "#E99D00",
  planned: "#28A745",
  none: "#9A9CA5",
};
