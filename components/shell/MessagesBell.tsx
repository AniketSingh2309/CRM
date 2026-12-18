"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";

/** Navbar "Chat" link with a live unread-message badge (polls the API). */
export function MessagesBell({ initialUnread = 0 }: { initialUnread?: number }) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(initialUnread);
  const active = pathname.startsWith("/crm/messages");

  useEffect(() => {
    let alive = true;
    async function poll() {
      try {
        const res = await fetch("/api/messages", { cache: "no-store" });
        if (res.ok && alive) {
          const d = await res.json();
          if (typeof d.unread === "number") setUnread(d.unread);
        }
      } catch {
        /* transient — retry next tick */
      }
    }
    poll();
    const id = setInterval(poll, 8000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [pathname]);

  return (
    <Link
      href="/crm/messages"
      className={`relative rounded px-3 py-1.5 text-md text-white hover:bg-white/10 ${active ? "bg-white/15" : ""}`}
    >
      <span className="inline-flex items-center gap-1">
        <MessageCircle size={14} /> Chat
      </span>
      {unread > 0 && (
        <span className="absolute right-0 top-0 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-brand shadow">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
