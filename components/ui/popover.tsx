"use client";

import * as RPopover from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";

export const Popover = RPopover.Root;
export const PopoverTrigger = RPopover.Trigger;
export const PopoverAnchor = RPopover.Anchor;

export function PopoverContent({
  children,
  className,
  align = "center",
  side = "bottom",
  sideOffset = 6,
}: {
  children: React.ReactNode;
  className?: string;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom" | "left" | "right";
  sideOffset?: number;
}) {
  return (
    <RPopover.Portal>
      <RPopover.Content
        align={align}
        side={side}
        sideOffset={sideOffset}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "z-50 rounded-o border border-gray-200 bg-white p-2 shadow-dropdown animate-fade-in",
          className
        )}
      >
        {children}
      </RPopover.Content>
    </RPopover.Portal>
  );
}
