import { randomUUID } from "node:crypto";
import { sameOrigin, isAdmin } from "@/lib/auth";
import { readAcademy } from "@/lib/store";
import { currentHash, getProgress } from "@/lib/progress-store";
import { currentCoachHash } from "@/lib/coach-session";
import { findCoach } from "@/lib/coach-access";
import { studentMembership } from "@/lib/premium-policy";
import { cloudCAS, cloudRead, cloudInsert } from "@/lib/cloud-store";
import {
  archive,
  assign,
  attempt,
  stats,
  view,
  type Book,
  type User,
  PracticeError,
  ensure,
} from "@/lib/workouts";
export const dynamic = "force-dynamic";
const table = "knightly_progress",
  key = "workouts-v1";
const reply = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function session(): Promise<User | null> {
  const [admin, coach, hash, p, db] = await Promise.all([
    isAdmin(),
    currentCoachHash(),
    currentHash(),
    getProgress(),
    readAcademy(),
  ]);
  const account = findCoach(p, coach);
  const students = db.students.map(({ id, name, group }) => ({
    id,
    name,
    group,
  }));
  if (admin) return { role: "admin", id: "admin", students };
  if (account && db.trainers.some((t) => t.id === account.trainerId))
    return {
      role: "coach",
      id: account.trainerId,
      students: students.filter((s) => account.studentIds.includes(s.id)),
    };
  const m = studentMembership(db, p, hash, Date.now());
  return m?.allowed
    ? { role: "student", id: m.student.id, students: [] }
    : null;
}
function error(e: unknown) {
  if (e instanceof PracticeError) return reply({ error: e.message }, 400);
  if (e instanceof SyntaxError)
    return reply({ error: "Проверьте данные" }, 400);
  console.error("Workouts unavailable", e);
  return reply(
    { error: "Не удалось загрузить задания. Обновите страницу." },
    503,
  );
}
const denied = () =>
  reply({ error: "Проверьте вход и срок действия подписки." }, 403);
export async function GET() {
  try {
    const u = await session();
    if (!u) return denied();
    const row = await cloudRead<Book>(table, key);
    return reply(view(row?.state ?? { tasks: [], results: [] }, u));
  } catch (e) {
    return error(e);
  }
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return denied();
  try {
    const u = await session();
    if (!u) return denied();
    const raw = await req.text();
    if (raw.length > 5000)
      return reply({ error: "Слишком большой запрос" }, 413);
    const b = JSON.parse(raw);
    ensure(
      b && ["move", "assign", "archive"].includes(b.action),
      "Неизвестное действие",
    );
    if ((b.action === "move") !== (u.role === "student")) return denied();
    const id = randomUUID();
    for (let i = 0; i < 8; i++) {
      const row = await cloudRead<Book>(table, key),
        book: Book = row?.state ?? { tasks: [], results: [] };
      const now = Date.now();
      let result;
      if (b.action === "move")
        result = attempt(book, u, b.id, b.move, b.step, now);
      else if (b.action === "assign") assign(book, u, b, id);
      else archive(book, u, b.id, b.archived);
      if (
        row
          ? await cloudCAS(table, key, row.revision, book)
          : await cloudInsert(table, key, book)
      )
        return reply(
          result ? { ...result, stats: stats(book, u, now) } : view(book, u),
        );
    }
    return reply({ error: "Задание обновляется. Повторите попытку." }, 409);
  } catch (e) {
    return error(e);
  }
}
