"use client";

import * as RDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export function Dialog({
  open,
  onOpenChange,
  title,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const width = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" }[size];
  return (
    <RDialog.Root open={open} onOpenChange={onOpenChange}>
      <RDialog.Portal>
        <RDialog.Overlay className="fixed inset-0 z-50 bg-black/40 animate-fade-in" />
        <RDialog.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 w-[95vw] -translate-x-1/2 -translate-y-1/2 rounded-o-lg bg-white shadow-dropdown animate-fade-in",
            width
          )}
        >
          <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
            <RDialog.Title className="text-lg font-semibold text-gray-900">{title}</RDialog.Title>
            <RDialog.Close className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
              <X size={18} />
            </RDialog.Close>
          </div>
          <div className="max-h-[70vh] overflow-y-auto px-4 py-4">{children}</div>
          {footer && (
            <div className="flex items-center gap-2 border-t border-gray-200 px-4 py-3">{footer}</div>
          )}
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}
