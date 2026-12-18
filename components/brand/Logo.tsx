import { cn } from "@/lib/utils";

export function Monogram({
  size = 28,
  light = false,
  className,
}: {
  size?: number;
  light?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-o font-bold",
        light ? "bg-white text-brand" : "text-white shadow-brand",
        className
      )}
      style={{
        width: size,
        height: size,
        ...(light ? {} : { background: "var(--o-brand-gradient)" }),
        fontSize: size * 0.42,
        letterSpacing: "-0.03em",
      }}
    >
      C5
    </span>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Monogram size={24} light={light} />
      <span className={cn("text-md font-semibold tracking-tight", light ? "text-white" : "text-gray-900")}>
        Core5 <span className="font-normal opacity-80">CRM</span>
      </span>
    </span>
  );
}
