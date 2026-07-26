import Image from "next/image";
import { ArrowRight, Play } from "lucide-react";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";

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
      <Container className="grid items-center gap-12 py-20 lg:grid-cols-2 lg:py-28">
        <div className="flex flex-col items-start gap-6">
          <Badge>
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            Built for serious chess academies
          </Badge>

          <h1 className="text-balance text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Master chess through structured training
          </h1>

          <p className="max-w-lg text-pretty text-lg leading-relaxed text-muted-foreground">
            Knightly gives academies one place to manage students, track their
            progress, and analyze every game so coaches can focus on what
            matters: making players better.
          </p>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button as="a" href="/dashboard" variant="primary" size="lg">
              Get Started
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button as="a" href="#features" variant="secondary" size="lg">
              <Play className="h-4 w-4" aria-hidden="true" />
              See How It Works
            </Button>
          </div>
        </div>

        <div className="relative">
          <div className="absolute -inset-4 -z-10 rounded-3xl bg-primary/5 blur-2xl" aria-hidden="true" />
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <Image
              src="/images/knight-hero.png"
              alt="A marble chess knight piece lit with a subtle emerald accent"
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
