import { cn } from "@/lib/utils";

/** Yellow highlighter-marker text, as in the Core5 brand style. */
export function Hl({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("o-hl font-bold", className)}>{children}</span>;
}

/** A page heading: dark navy with an optional highlighted segment. */
export function PageHeading({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h1 className={cn("text-xl font-bold tracking-tight text-gray-900", className)}>{children}</h1>
  );
}
