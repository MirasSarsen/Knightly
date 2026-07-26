import Container from "@/components/ui/Container";

const stats = [
  { value: "500+", label: "Students trained" },
  { value: "50+", label: "Academies onboard" },
  { value: "1000+", label: "Games analyzed" },
  { value: "98%", label: "Coach satisfaction" },
];

export default function Stats() {
  return (
    <section className="border-y border-border bg-muted/40 py-14">
      <Container>
        <dl className="grid grid-cols-2 gap-8 text-center md:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="flex flex-col gap-1">
              <dt className="text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                {stat.value}
              </dt>
              <dd className="text-sm text-muted-foreground">{stat.label}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
