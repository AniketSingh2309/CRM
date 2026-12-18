"use client";

import { useTransition, useEffect } from "react";
import { Mail, CalendarDays, RefreshCw, Unplug, CheckCircle2, AlertTriangle, Plug, Copy } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { disconnectGoogle, syncGmailNow, syncCalendarNow } from "@/app/actions/integrations";
import { formatIST } from "@/lib/ist";
import { useRouter } from "next/navigation";
import { Hl } from "@/components/brand/Highlight";

const ERROR_MESSAGES: Record<string, string> = {
  notconfigured: "Google OAuth isn't configured yet. Add AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET to .env.",
  oauth: "Sign-in verification failed. Please try connecting again.",
  exchange: "Google rejected the connection. Check your OAuth credentials and redirect URI.",
  norefresh: "Connected, but Google didn't return a refresh token. Remove the app's access in your Google account, then connect again.",
  access_denied: "You declined the Google permissions. Connect again and allow access.",
};

export function IntegrationsClient({
  status,
  configured,
  redirectUri,
  notice,
}: {
  configured: boolean;
  redirectUri: string;
  notice: string | null;
  status: {
    email: string;
    gmailConnected: boolean;
    calendarConnected: boolean;
    needsReconnect: boolean;
    lastGmailSyncAt: string | null;
    lastCalendarSyncAt: string | null;
  };
}) {
  const { toast } = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();

  // Surface the OAuth redirect result once.
  useEffect(() => {
    if (!notice) return;
    if (notice === "connected") toast({ title: "Google connected", message: "Gmail and Calendar are ready." });
    else toast({ kind: "danger", title: "Could not connect Google", message: ERROR_MESSAGES[notice] || "Please try again." });
    router.replace("/settings/integrations");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notice]);

  const anyConnected = (status.gmailConnected || status.calendarConnected) && !status.needsReconnect;

  return (
    <div className="mx-auto w-full max-w-4xl p-6">
      <h1 className="mb-1 text-xl font-bold tracking-tight text-gray-900">My <Hl>Integrations</Hl></h1>
      <p className="mb-5 text-md text-gray-500">{status.email}</p>

      {!configured && (
        <div className="o-card o-card-yellow mb-4 p-4">
          <div className="flex items-center gap-2 text-md font-bold text-gray-800">
            <AlertTriangle size={16} className="text-o-warning" /> Google OAuth not configured
          </div>
          <p className="mt-1 text-sm font-medium text-gray-600">
            To enable Gmail &amp; Calendar, add your Google OAuth credentials to <b>.env</b> and register this redirect URI
            in the Google Cloud console:
          </p>
          <button
            className="mt-2 inline-flex items-center gap-1.5 rounded-o border border-gray-300 bg-white px-2 py-1 text-sm font-semibold text-gray-700"
            onClick={() => { navigator.clipboard?.writeText(redirectUri); toast({ title: "Copied" }); }}
          >
            <Copy size={13} /> {redirectUri}
          </button>
        </div>
      )}

      {status.needsReconnect && configured && (
        <div className="mb-4 flex items-center gap-2 rounded-o border-l-4 bg-amber-50 p-3 text-md" style={{ borderLeftColor: "var(--o-warning)" }}>
          <AlertTriangle size={16} style={{ color: "var(--o-warning)" }} />
          Your Google connection expired. Click “Connect Google” to re-authorize.
        </div>
      )}

      <div className="flex flex-col gap-3">
        <IntegrationRow
          icon={<Mail size={18} />}
          title="Gmail"
          desc="Send emails from the chatter and sync replies into leads."
          connected={status.gmailConnected && !status.needsReconnect}
          configured={configured}
          lastSync={status.lastGmailSyncAt}
          onSync={() =>
            start(async () => {
              const res = await syncGmailNow();
              if (res.ok) toast({ title: `Synced`, message: `${res.data?.count ?? 0} new message(s).` });
              else toast({ kind: "danger", title: "Sync failed", message: res.error });
              router.refresh();
            })
          }
          pending={pending}
        />
        <IntegrationRow
          icon={<CalendarDays size={18} />}
          title="Google Calendar & Meet"
          desc="Create events with Meet links and keep meetings in two-way sync."
          connected={status.calendarConnected && !status.needsReconnect}
          configured={configured}
          lastSync={status.lastCalendarSyncAt}
          onSync={() =>
            start(async () => {
              const res = await syncCalendarNow();
              if (res.ok) toast({ title: "Calendar synced", message: `${res.data?.count ?? 0} change(s).` });
              else toast({ kind: "danger", title: "Sync failed", message: res.error });
              router.refresh();
            })
          }
          pending={pending}
        />
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <a
          href={configured ? "/api/google/connect" : undefined}
          aria-disabled={!configured}
          className={`o-btn o-btn-primary ${!configured ? "pointer-events-none opacity-50" : ""}`}
        >
          <Plug size={14} /> {anyConnected ? "Reconnect Google" : "Connect Google"}
        </a>
        {anyConnected && (
          <button
            className="o-btn o-btn-secondary"
            disabled={pending}
            onClick={() =>
              start(async () => {
                if (!confirm("Disconnect Google? Email and calendar sync will stop.")) return;
                await disconnectGoogle();
                toast({ title: "Google disconnected" });
                router.refresh();
              })
            }
          >
            <Unplug size={14} /> Disconnect
          </button>
        )}
      </div>

      <p className="mt-3 text-sm font-medium text-gray-400">
        Each person connects their own Google account here — emails send from your address and meetings land in your calendar.
      </p>
    </div>
  );
}

function IntegrationRow({
  icon, title, desc, connected, configured, lastSync, onSync, pending,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  connected: boolean;
  configured: boolean;
  lastSync: string | null;
  onSync: () => void;
  pending: boolean;
}) {
  return (
    <div className="o-card flex items-center gap-4 p-4">
      <span className="flex h-10 w-10 items-center justify-center rounded-o bg-gray-100 text-brand">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-md font-semibold text-gray-800">{title}</span>
          {connected ? (
            <span className="flex items-center gap-1 text-sm text-o-success"><CheckCircle2 size={14} /> Connected</span>
          ) : (
            <span className="text-sm text-gray-400">Not connected</span>
          )}
        </div>
        <div className="text-sm text-gray-500">{desc}</div>
        {lastSync && <div className="text-xs text-gray-400">Last sync: {formatIST(lastSync)}</div>}
      </div>
      {connected ? (
        <button className="o-btn o-btn-secondary" disabled={pending} onClick={onSync}>
          <RefreshCw size={14} className={pending ? "animate-spin" : ""} /> Sync now
        </button>
      ) : (
        <a
          href={configured ? "/api/google/connect" : undefined}
          aria-disabled={!configured}
          className={`o-btn o-btn-primary ${!configured ? "pointer-events-none opacity-50" : ""}`}
        >
          <Plug size={14} /> Connect
        </a>
      )}
    </div>
  );
}
