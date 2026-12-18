import { randomUUID, randomInt } from "node:crypto";
import { sameOrigin } from "@/lib/auth";
import { paidStudentId } from "@/lib/premium-access";
import { readAcademy } from "@/lib/store";
import { getProgress } from "@/lib/progress-store";
import { readSocial } from "@/lib/league-store";
import { canChat } from "@/lib/league";
import { activeMatch, enqueue, type RatingMatch } from "@/lib/game-history";
import {
  readHistory,
  changeHistory,
  archiveFinished,
} from "@/lib/game-history-store";
import { readRoom, updateRoom, openFriendlyRoom } from "@/lib/online-store";
import { RoomError, roomCode, viewRoom, isJoined } from "@/lib/online-room";
import { isTimeControl } from "@/lib/time-control";
import type { Invitation } from "@/lib/friendly-invitations";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const asInvite = (m: RatingMatch): Invitation => ({
  id: m.id,
  from: m.white,
  to: m.black,
  white: m.white,
  black: m.black,
  code: m.code,
  control: m.control,
  at: m.at,
  expiresAt: m.at + 120000,
  status: "accepted",
  acceptedAt: m.at,
  rated: true,
});
async function current(me: string) {
  let h = await readHistory();
  let started = false;
  const m = activeMatch(h, me);
  if (m) {
    try {
      const r = await readRoom(m.code);
      if (r.members?.inviteId === m.id) {
        started = isJoined(r);
        if (r.aborted)
          await changeHistory((s) => {
            const x = s.matches.find((x) => x.id === m.id);
            if (x) x.cancelled = true;
          });
        else await archiveFinished(r);
        h = await readHistory();
      }
    } catch (e) {
      if (!(e instanceof RoomError && e.code === 404)) throw e;
    }
  }
  return { h, started };
}
function snapshot(
  h: Awaited<ReturnType<typeof readHistory>>,
  me: string,
  started = false,
) {
  const m = activeMatch(h, me),
    q = h.queue.find((x) => x.id === me && Date.now() - x.at < 60000);
  return {
    match: m
      ? {
          id: m.id,
          control: m.control,
          canCancel: !started && Date.now() - m.at >= 120000,
        }
      : null,
    waiting: !!q,
    secondsLeft: q
      ? Math.max(0, Math.ceil((q.at + 60000 - Date.now()) / 1000))
      : 0,
    control: q?.control ?? null,
  };
}
export async function GET() {
  try {
    const me = await paidStudentId();
    if (!me)
      return reply({ error: "Требуется оплаченный аккаунт ученика" }, 403);
    const { h, started } = await current(me);
    return reply(snapshot(h, me, started));
  } catch (e) {
    console.error(e);
    return reply({ error: "Подбор временно недоступен" }, 503);
  }
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return reply({ error: "Недопустимый источник" }, 403);
  try {
    const me = await paidStudentId();
    if (!me)
      return reply({ error: "Требуется оплаченный аккаунт ученика" }, 403);
    const raw = await req.text();
    if (raw.length > 1024)
      return reply({ error: "Слишком большой запрос" }, 413);
    const b = JSON.parse(raw),
      { h, started } = await current(me),
      m = activeMatch(h, me),
      now = Date.now();
    if (b.action === "join") {
      if (!isTimeControl(b.control))
        return reply({ error: "Выберите контроль времени" }, 400);
      const control = b.control;
      const [db, p, s] = await Promise.all([
        readAcademy(),
        getProgress(),
        readSocial(),
      ]);
      if (s.suspended.includes(me))
        return reply({ error: "Подбор недоступен" }, 403);
      const id = randomUUID(),
        code = roomCode(),
        white = randomInt(2) === 0;
      await changeHistory((state) =>
        enqueue(
          state,
          me,
          control,
          now,
          (peer) => canChat(db, p, s, me, peer, now),
          (peer) => ({
            id,
            code,
            white: white ? me : peer,
            black: white ? peer : me,
            control,
            at: now,
          }),
        ),
      );
      return reply(snapshot(await readHistory(), me, started));
    }
    if (b.action === "leave") {
      await changeHistory((s) => {
        s.queue = s.queue.filter((q) => q.id !== me);
      });
      return reply(snapshot(await readHistory(), me, started));
    }
    if (!m || m.id !== b.id) return reply({ error: "Матч недоступен" }, 404);
    if (b.action === "open") {
      const [db, p, s] = await Promise.all([
        readAcademy(),
        getProgress(),
        readSocial(),
      ]);
      if (!started && !canChat(db, p, s, m.white, m.black, now))
        return reply({ error: "Соперник сейчас недоступен" }, 403);
      const { room, token } = await openFriendlyRoom(asInvite(m), me);
      return reply({ room: viewRoom(room, token), token });
    }
    if (b.action === "cancel") {
      if (now - m.at < 120000)
        return reply({ error: "Подождите подключения соперника" }, 409);
      let r;
      try {
        r = await readRoom(m.code);
      } catch (e) {
        if (!(e instanceof RoomError && e.code === 404)) throw e;
        r = (await openFriendlyRoom(asInvite(m), me)).room;
      }
      if (r.members?.inviteId !== m.id)
        return reply({ error: "Конфликт матча" }, 409);
      await updateRoom(m.code, (room) => {
        if (room.members?.inviteId !== m.id || isJoined(room))
          throw new RoomError(
            "Партия уже началась. Завершите её на доске.",
            409,
          );
        room.aborted = true;
        room.revision++;
        room.updatedAt = now;
      });
      await changeHistory((s) => {
        const x = s.matches.find((x) => x.id === m.id);
        if (x) x.cancelled = true;
      });
      return reply(snapshot(await readHistory(), me, started));
    }
    return reply({ error: "Неизвестное действие" }, 400);
  } catch (e) {
    console.error(e);
    return reply(
      {
        error:
          e instanceof RoomError ? e.message : "Не удалось выполнить действие",
      },
      e instanceof RoomError ? e.code : 400,
    );
  }
}
