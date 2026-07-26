import { Users, LineChart, Trophy, NotebookPen } from "lucide-react";
import Container from "@/components/ui/Container";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";

const features = [
  {
    Icon: Users,
    title: "Управление учениками",
    description:
      "Профили, рейтинги и группы каждого ученика академии. Тренеры и наставники — в одном месте.",
  },
  {
    Icon: LineChart,
    title: "Анализ партий",
    description:
      "Загружайте партии и разбирайте их ход за ходом с помощью движка, превращая ошибки в уроки.",
  },
  {
    Icon: Trophy,
    title: "Отслеживание турниров",
    description:
      "Результаты турниров, изменение рейтинга и достижения наших игроков — под рукой.",
  },
  {
    Icon: NotebookPen,
    title: "Домашние задания",
    description:
      "Задания по тактике, дебютам и эндшпилю, с отслеживанием выполнения и точности каждого ученика.",
  },
];

export default function Features() {
  return (
    <section id="features" className="scroll-mt-16 py-20 lg:py-28">
      <Container>
        <div className="flex max-w-2xl flex-col gap-4">
          <Badge>Внутренний инструмент академии</Badge>
          <h2 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Всё, что нужно для тренировок — в одном месте
          </h2>
          <p className="text-pretty text-lg leading-relaxed text-muted-foreground">
            От первого урока до турнирного зала — Knightly берёт на себя
            организацию, чтобы тренеры могли посвящать время тренировкам.
          </p>
        </div>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ Icon, title, description }) => (
            <Card key={title} className="flex flex-col gap-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-muted text-primary">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="text-lg font-semibold text-foreground">{title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            </Card>
          ))}
        </div>
      </Container>
    </section>
  );
}
