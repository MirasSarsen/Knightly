import Link from "next/link";
import { MessageCircle, Mail } from "lucide-react";
import Container from "@/components/ui/Container";
import Logo from "@/components/layout/Logo";

const columns = [
  {
    title: "Платформа",
    links: [
      { label: "Возможности", href: "#features" },
      { label: "Анализ партий", href: "#features" },
      { label: "Турниры", href: "#features" },
      { label: "Расписание", href: "#features" },
    ],
  },
  {
    title: "Академия",
    links: [
      { label: "О нас", href: "#about" },
      { label: "Тренеры", href: "#" },
      { label: "Контакты", href: "#" },
    ],
  },
  {
    title: "Документы",
    links: [
      { label: "Конфиденциальность", href: "#" },
      { label: "Условия использования", href: "#" },
    ],
  },
];

const socials = [
  { label: "Сообщество", href: "#", Icon: MessageCircle },
  { label: "Почта", href: "#", Icon: Mail },
];

export default function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <Container className="py-14">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-5">
          <div className="col-span-2">
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Внутренняя платформа нашей шахматной академии — для тренеров
              и учеников, которые серьёзно относятся к развитию.
            </p>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h3 className="text-sm font-semibold text-foreground">
                {column.title}
              </h3>
              <ul className="mt-4 flex flex-col gap-3">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border pt-8 sm:flex-row">
          <p className="text-sm text-muted-foreground">
            {"\u00A9"} {new Date().getFullYear()} Knightly. Все права защищены.
          </p>
          <div className="flex items-center gap-3">
            {socials.map(({ label, href, Icon }) => (
              <Link
                key={label}
                href={href}
                aria-label={label}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </Container>
    </footer>
  );
}
