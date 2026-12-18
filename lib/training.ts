export const levels = [
  "Базовый · Без разряда",
  "Лёгкий · IV–III разряды",
  "Средний · II–I разряды",
  "Сложный · Кандидат в мастера спорта и выше",
];
export function tier(id: string) {
  if (id.startsWith("two-")) return 3;
  if (id.startsWith("fork-") || ["opening", "promotion"].includes(id)) return 2;
  if (id.startsWith("mate-") || ["guard", "fool"].includes(id)) return 1;
  return 0;
}
