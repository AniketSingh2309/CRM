export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.readonly",
];

export const SCOPE_STRING = GOOGLE_SCOPES.join(" ");

export function hasGmail(scope?: string | null) {
  return !!scope && scope.includes("gmail.send");
}
export function hasCalendar(scope?: string | null) {
  return !!scope && scope.includes("calendar.events");
}
