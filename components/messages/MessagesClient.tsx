"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Search, Send, MessagesSquare, Paperclip, Download, File as FileIcon, Megaphone, Users } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { useToast } from "@/components/ui/toast";
import { ROLE_LABEL } from "@/lib/roles";
import { sendDirectMessage, broadcastMessage, confirmAttachment } from "@/app/actions/messages";
import type { Conversation, ChatMessage } from "@/lib/queries/messages";
import type { BroadcastGroup } from "@/lib/queries/broadcast";
import type { Role } from "@prisma/client";

const POLL_MS = 2500;
const MAX_BYTES = 1024 * 1024 * 1024; // 1 GiB

type UploadRow = {
  id: string;
  toUserId: string;
  name: string;
  size: number;
  type: string;
  progress: number;
  failed?: boolean;
};

function timeLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const days = Math.round((now.getTime() - d.getTime()) / 86400000);
  if (days < 7) return d.toLocaleDateString([], { weekday: "short" });
  return d.toLocaleDateString([], { day: "2-digit", month: "short" });
}

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB"];
  let i = -1;
  let v = n;
  do {
    v /= 1024;
    i++;
  } while (v >= 1024 && i < units.length - 1);
  return `${v.toFixed(v < 10 ? 1 : 0)} ${units[i]}`;
}

/** Ask the server for a URL to upload to (R2 presigned URL, or the local route). */
async function presignUpload(
  toUserId: string,
  file: File
): Promise<{ key: string; uploadUrl: string; mode: string; contentType: string }> {
  const res = await fetch("/api/messages/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to: toUserId, fileName: file.name, fileType: file.type, size: file.size }),
  });
  if (!res.ok) {
    let msg = "Could not start the upload.";
    try {
      msg = (await res.json()).error || msg;
    } catch {
      /* keep default */
    }
    throw new Error(msg);
  }
  return res.json();
}

/** PUT the raw file to the given URL via XHR so we get real progress events. */
function putWithProgress(
  uploadUrl: string,
  file: File,
  contentType: string,
  onProgress: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", contentType || "application/octet-stream");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`Upload failed (${xhr.status}).`));
    xhr.onerror = () => reject(new Error("Network error during upload."));
    xhr.send(file);
  });
}

export function MessagesClient({
  meId,
  initialConversations,
  broadcastGroups = [],
}: {
  meId: string;
  initialConversations: Conversation[];
  broadcastGroups?: BroadcastGroup[];
}) {
  const { toast } = useToast();
  const [conversations, setConversations] = useState<Conversation[]>(initialConversations);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [broadcast, setBroadcast] = useState<BroadcastGroup | null>(null);
  const [bDraft, setBDraft] = useState("");
  const [bSending, startBroadcast] = useTransition();
  const [thread, setThread] = useState<ChatMessage[]>([]);
  const [uploads, setUploads] = useState<UploadRow[]>([]);
  const [peerTyping, setPeerTyping] = useState(false);
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, start] = useTransition();
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const selectedRef = useRef<string | null>(null);
  const lastTypingSent = useRef(0);
  selectedRef.current = selectedId;

  const refresh = useCallback(async (withId: string | null) => {
    const url = withId ? `/api/messages?with=${encodeURIComponent(withId)}` : "/api/messages";
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.conversations)) setConversations(data.conversations);
      // only apply thread/typing if the selection hasn't changed meanwhile
      if (withId && withId === selectedRef.current) {
        if (Array.isArray(data.thread)) setThread(data.thread);
        setPeerTyping(!!data.typing);
      }
    } catch {
      /* transient network error — next poll will retry */
    }
  }, []);

  // Load the thread when a conversation is opened.
  useEffect(() => {
    setThread([]);
    setPeerTyping(false);
    if (!selectedId) return;
    refresh(selectedId);
  }, [selectedId, refresh]);

  // Poll for new messages / unread / typing changes.
  useEffect(() => {
    const id = setInterval(() => refresh(selectedRef.current), POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  // Keep the thread scrolled to the newest message / typing bubble.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread, uploads, peerTyping, selectedId]);

  const selected = conversations.find((c) => c.user.id === selectedId) || null;
  const myUploads = uploads.filter((u) => u.toUserId === selectedId);

  const filtered = q.trim()
    ? conversations.filter((c) =>
        `${c.user.name} ${c.user.email}`.toLowerCase().includes(q.trim().toLowerCase())
      )
    : conversations;

  function pingTyping(toUserId: string) {
    const now = Date.now();
    if (now - lastTypingSent.current < 2300) return;
    lastTypingSent.current = now;
    fetch(`/api/messages/typing?to=${encodeURIComponent(toUserId)}`, { method: "POST" }).catch(() => {});
  }

  function send() {
    const body = draft.trim();
    if (!body || !selectedId) return;
    const toUserId = selectedId;
    const optimistic: ChatMessage = {
      id: `tmp-${Date.now()}`,
      body,
      senderId: meId,
      mine: true,
      createdAt: new Date().toISOString(),
      read: false,
      file: null,
    };
    setThread((t) => [...t, optimistic]);
    setDraft("");
    start(async () => {
      const res = await sendDirectMessage({ toUserId, body });
      if (!res.ok) {
        setThread((t) => t.filter((m) => m.id !== optimistic.id));
        setDraft(body);
        toast({ kind: "danger", title: "Message not sent", message: res.error });
        return;
      }
      refresh(toUserId);
    });
  }

  function openUser(id: string) {
    setBroadcast(null);
    setSelectedId(id);
  }
  function openBroadcast(g: BroadcastGroup) {
    setSelectedId(null);
    setBroadcast(g);
    setBDraft("");
  }

  function sendBroadcast() {
    const body = bDraft.trim();
    const group = broadcast;
    if (!body || !group) return;
    startBroadcast(async () => {
      const res = await broadcastMessage({ groupId: group.id, body });
      if (!res.ok) {
        toast({ kind: "danger", title: "Broadcast not sent", message: res.error });
        return;
      }
      setBDraft("");
      const n = res.data?.count ?? 0;
      toast({
        kind: "success",
        title: "Message sent",
        message: `Delivered privately to ${n} ${n === 1 ? "person" : "people"} in ${group.label}.`,
      });
      refresh(selectedRef.current);
    });
  }

  function onPickFiles(list: FileList | null) {
    if (!list || !selectedId) return;
    const toUserId = selectedId;
    for (const file of Array.from(list)) {
      if (file.size > MAX_BYTES) {
        toast({ kind: "danger", title: "File too large", message: `${file.name} is over the 1 GB limit.` });
        continue;
      }
      if (file.size === 0) {
        toast({ kind: "danger", title: "Empty file", message: `${file.name} is empty.` });
        continue;
      }
      const uid = `up-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setUploads((u) => [
        ...u,
        { id: uid, toUserId, name: file.name, size: file.size, type: file.type, progress: 0 },
      ]);
      (async () => {
        try {
          const pre = await presignUpload(toUserId, file);
          await putWithProgress(pre.uploadUrl, file, pre.contentType, (pct) =>
            setUploads((u) => u.map((r) => (r.id === uid ? { ...r, progress: pct } : r)))
          );
          const res = await confirmAttachment({
            toUserId,
            key: pre.key,
            fileName: file.name,
            fileType: file.type || "application/octet-stream",
          });
          if (!res.ok) throw new Error(res.error);
          setUploads((u) => u.filter((r) => r.id !== uid));
          refresh(toUserId);
        } catch (err) {
          setUploads((u) => u.map((r) => (r.id === uid ? { ...r, failed: true } : r)));
          toast({ kind: "danger", title: "Upload failed", message: (err as Error).message });
        }
      })();
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="flex h-full min-h-0 overflow-hidden">
      {/* conversation list */}
      <aside className="flex w-72 shrink-0 flex-col border-r border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-3 py-3">
          <h1 className="font-display text-md font-extrabold text-gray-900">Messages</h1>
          <div className="mt-2 flex items-center gap-2 rounded-o bg-gray-100 px-2 py-1.5">
            <Search size={14} className="text-gray-400" />
            <input
              className="w-full border-0 bg-transparent text-sm outline-none"
              placeholder="Search people…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
        {broadcastGroups.length > 0 && !q.trim() && (
          <div className="border-b border-gray-200 bg-[#f4f8fd] px-2 py-2">
            <div className="flex items-center gap-1.5 px-1 pb-1 text-[11px] font-bold uppercase tracking-wide text-gray-400">
              <Megaphone size={12} /> Broadcast to a team
            </div>
            {broadcastGroups.map((g) => {
              const active = broadcast?.id === g.id;
              return (
                <button
                  key={g.id}
                  onClick={() => openBroadcast(g)}
                  className={`flex w-full items-center gap-2.5 rounded-o px-2 py-2 text-left transition hover:bg-white ${
                    active ? "bg-white ring-1 ring-[#c9d9f4]" : ""
                  }`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
                    <Megaphone size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold text-gray-900">{g.label}</div>
                    <div className="flex items-center gap-1 text-xs text-gray-500">
                      <Users size={12} /> {g.memberCount} {g.memberCount === 1 ? "member" : "members"}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {filtered.map((c) => {
            const active = c.user.id === selectedId;
            return (
              <button
                key={c.user.id}
                onClick={() => openUser(c.user.id)}
                className={`flex w-full items-center gap-2.5 border-b border-gray-100 px-3 py-2.5 text-left transition hover:bg-[#eef3fc] ${
                  active ? "bg-[#e9eefb]" : ""
                }`}
              >
                <Avatar name={c.user.name} email={c.user.email} color={c.user.color} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-bold text-gray-900">{c.user.name}</span>
                    {c.user.role in ROLE_LABEL && <RoleBadge role={c.user.role as Role} size="xs" />}
                  </div>
                  <div className="truncate text-sm text-gray-500">
                    {c.lastBody ? (
                      <>
                        {c.lastFromMe && <span className="text-gray-400">You: </span>}
                        {c.lastBody}
                      </>
                    ) : (
                      <span className="text-gray-400">No messages yet</span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {c.lastAt && <span className="text-[11px] font-medium text-gray-400">{timeLabel(c.lastAt)}</span>}
                  {c.unread > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-white">
                      {c.unread}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="px-3 py-10 text-center text-sm font-medium text-gray-400">No people found.</div>
          )}
        </div>
      </aside>

      {/* thread / broadcast composer */}
      <section className="flex min-w-0 flex-1 flex-col bg-[#faf9ff]">
        {broadcast ? (
          <>
            <header className="flex items-center gap-2.5 border-b border-gray-200 bg-white px-4 py-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white">
                <Megaphone size={18} />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-gray-900">{broadcast.label}</div>
                <div className="text-xs font-medium text-gray-400">
                  Combined message · {broadcast.memberCount}{" "}
                  {broadcast.memberCount === 1 ? "recipient" : "recipients"}
                </div>
              </div>
            </header>
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6">
              <div className="w-full max-w-xl">
                <div className="mb-3 flex items-start gap-2 rounded-o border border-[#c9d9f4] bg-[#eef3fc] px-3 py-2.5 text-sm text-gray-600">
                  <Megaphone size={16} className="mt-0.5 shrink-0 text-brand" />
                  <span>
                    Your message is delivered to each member of <b>{broadcast.label}</b> as a private
                    chat — they each get it individually and can reply to you one-to-one.
                  </span>
                </div>
                <textarea
                  className="o-input min-h-[160px] w-full resize-y py-2"
                  placeholder={`Write a message to everyone in ${broadcast.label}…`}
                  value={bDraft}
                  onChange={(e) => setBDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault();
                      sendBroadcast();
                    }
                  }}
                />
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[11px] text-gray-400">Press ⌘/Ctrl + Enter to send</span>
                  <button
                    className="o-btn o-btn-primary"
                    disabled={bSending || !bDraft.trim()}
                    onClick={sendBroadcast}
                  >
                    <Send size={15} /> Send to {broadcast.memberCount}{" "}
                    {broadcast.memberCount === 1 ? "person" : "people"}
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : selected ? (
          <>
            <header className="flex items-center gap-2.5 border-b border-gray-200 bg-white px-4 py-3">
              <Avatar name={selected.user.name} email={selected.user.email} color={selected.user.color} size={34} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-900">{selected.user.name}</span>
                  {selected.user.role in ROLE_LABEL && <RoleBadge role={selected.user.role as Role} size="xs" />}
                </div>
                <div className="truncate text-xs font-medium text-gray-400">
                  {peerTyping ? (
                    <span className="text-brand">typing…</span>
                  ) : (
                    selected.user.email
                  )}
                </div>
              </div>
            </header>

            <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              <div className="mx-auto flex max-w-2xl flex-col gap-2">
                {thread.map((m) => (
                  <MessageBubble key={m.id} m={m} />
                ))}

                {myUploads.map((u) => (
                  <div key={u.id} className="flex justify-end">
                    <div className="max-w-[78%] rounded-2xl rounded-br-sm border border-gray-200 bg-white px-3 py-2 shadow-sm">
                      <div className="flex items-center gap-2">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#e9eefb] text-brand">
                          <FileIcon size={18} />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-gray-800">{u.name}</div>
                          <div className="text-[11px] text-gray-400">
                            {u.failed ? "Failed" : `Uploading… ${u.progress}%`} · {formatBytes(u.size)}
                          </div>
                        </div>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
                        <div
                          className={`h-full rounded-full transition-all ${u.failed ? "bg-red-400" : "bg-brand"}`}
                          style={{ width: `${u.failed ? 100 : u.progress}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}

                {peerTyping && (
                  <div className="flex justify-start">
                    <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-gray-200 bg-white px-3.5 py-3 shadow-sm">
                      <span className="dm-typing-dot" />
                      <span className="dm-typing-dot" />
                      <span className="dm-typing-dot" />
                    </div>
                  </div>
                )}

                {thread.length === 0 && myUploads.length === 0 && !peerTyping && (
                  <div className="py-16 text-center text-sm font-medium text-gray-400">
                    No messages yet — say hello to {selected.user.name}.
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-gray-200 bg-white px-4 py-3">
              <div className="mx-auto flex max-w-2xl items-end gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => onPickFiles(e.target.files)}
                />
                <button
                  type="button"
                  title="Attach a file (up to 1 GB)"
                  className="o-btn o-btn-ghost h-[42px] w-[42px] shrink-0 px-0"
                  onClick={() => fileRef.current?.click()}
                >
                  <Paperclip size={18} />
                </button>
                <textarea
                  className="o-input max-h-40 min-h-[42px] flex-1 resize-none py-2"
                  rows={1}
                  placeholder={`Message ${selected.user.name}…`}
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (selectedId && e.target.value.trim()) pingTyping(selectedId);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                <button className="o-btn o-btn-primary h-[42px]" disabled={sending || !draft.trim()} onClick={send}>
                  <Send size={15} /> Send
                </button>
              </div>
              <div className="mx-auto mt-1 max-w-2xl text-[11px] text-gray-400">
                Attachments up to 1 GB · any file type
              </div>
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-gray-400">
            <MessagesSquare size={40} strokeWidth={1.5} />
            <div className="font-medium">Pick a person to start a private chat</div>
          </div>
        )}
      </section>
    </div>
  );
}

function MessageBubble({ m }: { m: ChatMessage }) {
  const hasFile = !!m.file;
  const mediaOnly = hasFile && !m.body.trim();
  return (
    <div className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[78%] overflow-hidden text-base shadow-sm ${
          hasFile
            ? `rounded-2xl border bg-white text-gray-800 ${m.mine ? "rounded-br-sm border-[#c9d9f4]" : "rounded-bl-sm border-gray-200"}`
            : m.mine
              ? "rounded-2xl rounded-br-sm bg-brand px-3.5 py-2 text-white"
              : "rounded-2xl rounded-bl-sm border border-gray-200 bg-white px-3.5 py-2 text-gray-800"
        }`}
      >
        {hasFile && <Attachment m={m} />}
        {!mediaOnly && (
          <div className={hasFile ? "px-3.5 pb-2 pt-1.5" : ""}>
            {m.body && <div className="whitespace-pre-wrap break-words">{m.body}</div>}
            <div className={`mt-0.5 text-right text-[10px] ${m.mine && !hasFile ? "text-white/70" : "text-gray-400"}`}>
              {timeLabel(m.createdAt)}
            </div>
          </div>
        )}
        {mediaOnly && (
          <div className="px-3 pb-1.5 pt-1 text-right text-[10px] text-gray-400">{timeLabel(m.createdAt)}</div>
        )}
      </div>
    </div>
  );
}

function Attachment({ m }: { m: ChatMessage }) {
  const f = m.file!;
  const url = `/api/messages/file/${m.id}`;
  const type = f.type || "";

  if (type.startsWith("image/")) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={f.name} className="max-h-72 w-auto max-w-full object-contain" />
      </a>
    );
  }
  if (type.startsWith("video/")) {
    return <video src={url} controls className="max-h-72 w-full max-w-sm bg-black" />;
  }
  if (type.startsWith("audio/")) {
    return (
      <div className="px-3 pt-3">
        <audio src={url} controls className="w-64 max-w-full" />
      </div>
    );
  }
  return (
    <a
      href={`${url}?download=1`}
      className="flex items-center gap-2.5 px-3 pt-3 no-underline hover:bg-gray-50"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#e9eefb] text-brand">
        <FileIcon size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold text-gray-800">{f.name}</div>
        <div className="text-[11px] text-gray-400">{formatBytes(f.size)}</div>
      </div>
      <Download size={16} className="shrink-0 text-gray-400" />
    </a>
  );
}
