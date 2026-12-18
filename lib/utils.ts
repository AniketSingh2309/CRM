import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Odoo 12-colour palette (index 0 = none). */
export const ODOO_COLORS = [
  "transparent", // 0 none
  "#F06050", // 1
  "#F4A460", // 2
  "#F7CD1F", // 3
  "#6CC1ED", // 4
  "#814968", // 5
  "#EB7E7F", // 6
  "#2C8397", // 7
  "#475577", // 8
  "#D6145F", // 9
  "#30C381", // 10
  "#9365B8", // 11
] as const;

/** Soft pill style for a tag: tinted bg + readable text. */
export function tagStyle(colorIndex: number) {
  const base = ODOO_COLORS[colorIndex] ?? ODOO_COLORS[0];
  if (colorIndex === 0) {
    return { backgroundColor: "#E7E9ED", color: "#374151" };
  }
  return { backgroundColor: hexToRgba(base, 0.16), color: darken(base) };
}

export function avatarColor(colorIndex: number) {
  const base = ODOO_COLORS[colorIndex === 0 ? 5 : colorIndex] ?? ODOO_COLORS[5];
  return base;
}

function hexToRgba(hex: string, alpha: number) {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function darken(hex: string) {
  const h = hex.replace("#", "");
  const r = Math.max(0, parseInt(h.substring(0, 2), 16) - 70);
  const g = Math.max(0, parseInt(h.substring(2, 4), 16) - 70);
  const b = Math.max(0, parseInt(h.substring(4, 6), 16) - 70);
  return `rgb(${r}, ${g}, ${b})`;
}

export const INR = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatINR(value: number | string | null | undefined) {
  const n = typeof value === "string" ? parseFloat(value) : value ?? 0;
  return INR.format(Number.isFinite(n as number) ? (n as number) : 0);
}

/** Compact INR for column headers e.g. ₹1.2L / ₹3.4Cr */
export function formatINRCompact(value: number) {
  if (value >= 1e7) return `₹${(value / 1e7).toFixed(1)}Cr`;
  if (value >= 1e5) return `₹${(value / 1e5).toFixed(1)}L`;
  if (value >= 1e3) return `₹${(value / 1e3).toFixed(1)}K`;
  return `₹${value.toFixed(0)}`;
}

export function initials(name?: string | null, email?: string | null) {
  const src = (name || email || "?").trim();
  const parts = src.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
