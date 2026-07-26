import Link from "next/link";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";
import Logo from "@/components/layout/Logo";

const navLinks = [
  { label: "Возможности", href: "#features" },
  { label: "О нас", href: "#about" },
];

export default function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur">
      <Container className="flex h-16 items-center justify-between gap-6">
        <Logo />

        <nav className="hidden items-center gap-8 md:flex" aria-label="Основная навигация">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Button as="a" href="/dashboard" variant="primary" size="sm">
            Войти
          </Button>
          <Button as="a" href="/register" variant="ghost" size="sm">
            Подать заявку
          </Button>
        </div>
      </Container>
    </header>
  );
}
