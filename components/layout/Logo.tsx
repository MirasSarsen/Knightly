import Link from "next/link";
import Image from "next/image";

export default function Logo() {
  return (
    <Link href="/" className="academy-logo inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
      <Image src="/images/academy-logo.png" alt="" width={48} height={41} className="h-10 w-12 shrink-0 object-contain" />
      <span>Шахматная Академия</span>
    </Link>
  );
}
