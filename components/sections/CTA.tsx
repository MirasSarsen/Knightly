import { ArrowRight } from "lucide-react";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";

export default function CTA() {
  return (
    <section id="pricing" className="scroll-mt-16 py-12 sm:py-20 lg:py-28">
      <Container>
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card px-4 py-10 sm:px-8 sm:py-16 text-center">
          <div
            className="pointer-events-none absolute inset-0 opacity-50"
            style={{
              backgroundImage:
                "radial-gradient(circle at 50% 0%, rgba(16,185,129,0.14), transparent 55%)",
            }}
            aria-hidden="true"
          />
          <div className="relative mx-auto flex max-w-2xl flex-col items-center gap-6">
            <h2 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Всё для тренировок — в одном личном кабинете
            </h2>
            <p className="text-pretty text-lg leading-relaxed text-muted-foreground">
              Тренеры могут управлять расписанием, учениками и заданиями. Шахматная лаборатория доступна всем.
            </p>
            <Button as="a" href="/dashboard" variant="primary" size="lg">
              Кабинет тренера
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </Container>
    </section>
  );
}
