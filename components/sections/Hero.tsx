import Image from "next/image";
import { ArrowRight, Play } from "lucide-react";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";


export default function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 -z-10 opacity-40"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 20%, rgba(16,185,129,0.12), transparent 45%)",
        }}
        aria-hidden="true"
      />
      <Container className="grid items-center gap-8 py-10 sm:py-16 lg:gap-12 lg:grid-cols-2 lg:py-28">
        <div className="flex flex-col items-start gap-6">

          <span className="eyebrow">ШАХМАТНАЯ АКАДЕМИЯ / УЧИСЬ · ИГРАЙ · РАСТИ</span>
          <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            Рабочее пространство нашей шахматной академии
          </h1>

          <p className="max-w-lg text-pretty text-lg leading-relaxed text-muted-foreground">
            «Шахматная Академия» — платформа, созданная для наших учеников:
            расписание, партии, домашние задания и прогресс учеников —
            всё в одном месте.
          </p>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
            <Button as="a" href="/online-game" variant="primary" size="lg">
              Начать тренировку
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button as="a" href="/register" variant="secondary" size="lg">
              <Play className="h-4 w-4" aria-hidden="true" />
              Записаться в академию
            </Button>
          </div>
        </div>

        <div className="relative">
          <div className="absolute -inset-4 -z-10 rounded-3xl bg-primary/5 blur-2xl" aria-hidden="true" />
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <Image
              src="/images/knight-hero.png"
              alt="Мраморная шахматная фигура коня с мягким изумрудным освещением"
              width={1024}
              height={1024}
              priority
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </Container>
    </section>
  );
}
