import { sameOrigin, isAdmin } from "@/lib/auth";
import { currentCoachHash } from "@/lib/coach-session";
import { findCoach } from "@/lib/coach-access";
import { currentHash, getProgress } from "@/lib/progress-store";
import { readAcademy } from "@/lib/store";
import { studentMembership } from "@/lib/premium-policy";
import { shortName, member } from "@/lib/league";
import { readSocial } from "@/lib/league-store";
import { change, event, events, sync } from "@/lib/arena-store";
import {
  ArenaError,
  check,
  createEvent,
  detail,
  editEvent,
  owns,
  summary,
  type Actor,
} from "@/lib/arena";
import { openFriendlyRoom } from "@/lib/online-store";
import { viewRoom } from "@/lib/online-room";
export const dynamic = "force-dynamic";
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function session() {
  const [db, p, coach, hash, admin] = await Promise.all([
    readAcademy(),
    getProgress(),
    currentCoachHash(),
    currentHash(),
    isAdmin(),
  ]);
  const trainer = db.trainers.find(
    (t) => t.id === findCoach(p, coach)?.trainerId,
  );
  const m = studentMembership(db, p, hash, Date.now());
  let u: Actor;
  if (admin) u = { role: "admin", id: "admin", name: "" };
  else if (trainer) u = { role: "coach", id: trainer.id, name: trainer.name };
  else if (m?.allowed)
    u = { role: "student", id: m.student.id, name: shortName(m.student) };
  else return null;
  return { u, db, p };
}
async function lobby(u: Actor, id?: unknown) {
  const list = await events();
  return reply({
    role: u.role,
    events: list.map((a) => summary(a, u)),
    event: id ? detail(event(list, id), u) : null,
  });
}
function failure(e: unknown) {
  if (e instanceof ArenaError) return reply({ error: e.message }, 400);
  if (e instanceof SyntaxError)
    return reply({ error: "Проверьте формат запроса" }, 400);
  console.error("Arena unavailable", e);
  return reply(
    { error: "Не удалось обновить турнир. Обновите страницу перед повтором." },
    503,
  );
}
export async function GET(req: Request) {
  try {
    const user = await session();
    if (!user) return reply({ error: "Требуется доступ к академии" }, 403);
    const id = new URL(req.url).searchParams.get("event");
    if (id) await sync(event(await events(), id));
    return await lobby(user.u, id);
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return reply({ error: "Недопустимый источник" }, 403);
  try {
    const user = await session();
    if (!user) return reply({ error: "Требуется доступ к академии" }, 403);
    const { u, db, p } = user,
      raw = await req.text();
    if (raw.length > 2048)
      return reply({ error: "Слишком большой запрос" }, 413);
    const b = JSON.parse(raw);
    check(b && typeof b.action === "string", "Проверьте данные");
    if (b.action === "create") {
      const fresh = createEvent(u, b);
      await change((list) => {
        check(list.length < 100, "Архив турниров заполнен");
        check(
          !list.some((a) => owns(a, u) && !a.finished),
          "Сначала завершите или отмените свой турнир",
        );
        list.unshift(fresh);
      });
      return await lobby(u, fresh.id);
    }
    if (b.action === "open" || b.action === "absent") {
      const a = event(await events(), b.event),
        round = a.rounds.at(-1),
        g = round?.boards.find((g) => g.id === b.board);
      check(round && g && !g.score && !a.finished, "Партия недоступна");
      if (b.action === "absent") {
        check(owns(a, u), "Только организатор");
        await sync(a, g.id);
        return await lobby(u, a.id);
      }
      check(
        u.role === "student" && (g.w === u.id || g.b === u.id),
        "Только участники этой партии",
      );
      const { room, token } = await openFriendlyRoom(
        {
          id: g.id,
          code: g.code,
          from: g.w,
          to: g.b,
          white: g.w,
          black: g.b,
          control: a.control,
          status: "accepted",
          at: round.at,
          expiresAt: round.at + 86400000,
        },
        u.id,
      );
      return reply({ room: viewRoom(room, token), token });
    }
    const social = b.action === "start" ? await readSocial() : null;
    const updated = await change((list) => {
      const a = event(list, b.event);
      if (b.action === "cancel") {
        check(
          owns(a, u) && !a.rounds.length,
          "Отмена доступна организатору до старта",
        );
        list.splice(list.indexOf(a), 1);
        return null;
      }
      if (b.action === "remove") {
        check(
          owns(a, u) &&
            !a.rounds.length &&
            !(u.role === "student" && u.id === b.player),
          "Нельзя исключить участника",
        );
        a.players = a.players.filter((x) => x.id !== b.player);
        return a;
      }
      if (social)
        for (const x of a.players) {
          check(
            member(db, p, x.id, Date.now()) && !social.suspended.includes(x.id),
            "Участник без доступа: " + x.name,
          );
          check(
            !social.blocks.some(
              (pair) =>
                pair.from === x.id && a.players.some((y) => y.id === pair.to),
            ),
            "В списке есть несовместимые участники. Проверьте блокировки.",
          );
        }
      editEvent(a, u, b, Date.now());
      return a;
    });
    if (updated && b.action === "start") await sync(updated);
    return await lobby(u, updated?.id);
  } catch (e) {
    return failure(e);
  }
}
