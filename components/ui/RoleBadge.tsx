import { ROLE_LABEL, ROLE_COLOR } from "@/lib/roles";
import { ODOO_COLORS } from "@/lib/utils";
import type { Role } from "@prisma/client";

function hexA(hex: string, a: number) {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}
function shade(hex: string) {
  const h = hex.replace("#", "");
  const r = Math.max(0, parseInt(h.substring(0, 2), 16) - 60);
  const g = Math.max(0, parseInt(h.substring(2, 4), 16) - 60);
  const b = Math.max(0, parseInt(h.substring(4, 6), 16) - 60);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Small colored role tag shown next to a user across the app.
 *  `onDark` renders a solid light pill for legibility on dark/navy bars. */
export function RoleBadge({
  role,
  size = "sm",
  className = "",
  onDark = false,
}: {
  role: Role;
  size?: "sm" | "xs";
  className?: string;
  onDark?: boolean;
}) {
  const base = ODOO_COLORS[ROLE_COLOR[role]] ?? "#814968";
  const pad = size === "xs" ? "px-1.5 py-0 text-[10px]" : "px-2 py-0.5 text-[11px]";
  const style = onDark
    ? { background: "#ffffff", color: shade(base) }
    : { background: hexA(base, 0.15), color: shade(base) };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-bold uppercase tracking-wide ${pad} ${className}`}
      style={style}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: base }} />
      {ROLE_LABEL[role]}
    </span>
  );
}
