"use client";

import { createContext, useContext, useState, useCallback } from "react";
import { X, CheckCircle2, AlertTriangle, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastKind = "success" | "warning" | "danger" | "info";
type Toast = { id: number; kind: ToastKind; title: string; message?: string };

type ToastCtx = {
  toast: (t: { kind?: ToastKind; title: string; message?: string }) => void;
};

const Ctx = createContext<ToastCtx>({ toast: () => {} });

export function useToast() {
  return useContext(Ctx);
}

const BORDER: Record<ToastKind, string> = {
  success: "var(--o-success)",
  warning: "var(--o-warning)",
  danger: "var(--o-danger)",
  info: "var(--o-info)",
};

const ICON: Record<ToastKind, React.ReactNode> = {
  success: <CheckCircle2 size={18} style={{ color: "var(--o-success)" }} />,
  warning: <AlertTriangle size={18} style={{ color: "var(--o-warning)" }} />,
  danger: <XCircle size={18} style={{ color: "var(--o-danger)" }} />,
  info: <Info size={18} style={{ color: "var(--o-info)" }} />,
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const remove = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const toast = useCallback(
    ({ kind = "success", title, message }: { kind?: ToastKind; title: string; message?: string }) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t, { id, kind, title, message }]);
      setTimeout(() => remove(id), 5000);
    },
    [remove]
  );

  return (
    <Ctx.Provider value={{ toast }}>
      {children}
      <div className="fixed right-4 top-4 z-[100] flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-slide-in flex items-start gap-2 rounded-o border-l-4 bg-white p-3 shadow-toast"
            style={{ borderLeftColor: BORDER[t.kind] }}
          >
            <div className="mt-0.5">{ICON[t.kind]}</div>
            <div className="min-w-0 flex-1">
              <div className="text-md font-semibold text-gray-800">{t.title}</div>
              {t.message && <div className="mt-0.5 text-sm text-gray-600">{t.message}</div>}
            </div>
            <button onClick={() => remove(t.id)} className={cn("text-gray-400 hover:text-gray-700")}>
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
