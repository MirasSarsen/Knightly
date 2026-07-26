import { Users, LineChart, Trophy, NotebookPen } from "lucide-react";
import Container from "@/components/ui/Container";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";

const features = [
  {
    Icon: Users,
    title: "Student Management",
    description:
      "Organize every student with profiles, ratings, and groups. Assign coaches and keep the whole roster in one place.",
  },
  {
    Icon: LineChart,
    title: "Game Analysis",
    description:
      "Import games and review them move by move with engine-backed insights that turn mistakes into lessons.",
  },
  {
    Icon: Trophy,
    title: "Tournament Tracking",
    description:
      "Follow results across events, monitor rating changes, and celebrate milestones as your players climb.",
  },
  {
    Icon: NotebookPen,
    title: "Homework System",
    description:
      "Assign tactics, openings, and endgame drills, then track completion and accuracy for every student.",
  },
];

export default function Features() {
  return (
    <section id="features" className="scroll-mt-16 py-20 lg:py-28">
      <Container>
        <div className="flex max-w-2xl flex-col gap-4">
          <Badge>Everything in one platform</Badge>
          <h2 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Tools that keep your academy running
          </h2>
          <p className="text-pretty text-lg leading-relaxed text-muted-foreground">
            From the first lesson to the podium, Knightly handles the
            administration so coaches can spend their time coaching.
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
