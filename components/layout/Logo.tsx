import Link from "next/link";
import { Crown } from "lucide-react";

export default function Logo() {
  return (
    <Link
      href="/"
      className="academy-logo inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Crown className="h-5 w-5" aria-hidden="true" />
      </span>
      <span>Шахматная Академия</span>
    </Link>
  );
}
