import type { ReactNode } from "react";

export default function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-border bg-card p-4 sm:p-6 transition-colors hover:border-primary/40 ${className}`}
    >
      {children}
    </div>
  );
}
