"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { cn } from "@/lib/utils";

export const Menu = DropdownMenu.Root;
export const MenuTrigger = DropdownMenu.Trigger;

export function MenuContent({
  children,
  align = "start",
  className,
  sideOffset = 4,
}: {
  children: React.ReactNode;
  align?: "start" | "center" | "end";
  className?: string;
  sideOffset?: number;
}) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-50 min-w-[200px] overflow-hidden rounded-o border border-gray-200 bg-white py-1 shadow-dropdown animate-fade-in",
          className
        )}
      >
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  );
}

export function MenuItem({
  children,
  onSelect,
  className,
  disabled,
  asChildHref,
}: {
  children: React.ReactNode;
  onSelect?: (e: Event) => void;
  className?: string;
  disabled?: boolean;
  asChildHref?: string;
}) {
  const cls = cn(
    "flex cursor-pointer items-center gap-2 px-3 py-1.5 text-base text-gray-700 outline-none data-[highlighted]:bg-gray-100 data-[disabled]:opacity-40",
    className
  );
  if (asChildHref) {
    return (
      <DropdownMenu.Item disabled={disabled} asChild>
        <Link href={asChildHref} className={cls}>
          {children}
        </Link>
      </DropdownMenu.Item>
    );
  }
  return (
    <DropdownMenu.Item disabled={disabled} onSelect={onSelect} className={cls}>
      {children}
    </DropdownMenu.Item>
  );
}

export function MenuLabel({ children }: { children: React.ReactNode }) {
  return <div className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-gray-400">{children}</div>;
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className="my-1 h-px bg-gray-200" />;
}
