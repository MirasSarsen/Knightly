import { cloudRead, cloudCAS, cloudInsert } from "./cloud-store";
import { advance, check, type Arena, type Board } from "./arena";
import { newFriendlyRoom, roomTopic, isJoined, type Room } from "./online-room";
import { updateRoom } from "./online-store";
import { outcome } from "./game-history";
const key = "academy-arena-v1",
  table = "knightly_progress";
export async function events() {
  return (await cloudRead<Arena[]>(table, key))?.state ?? [];
}
export async function change<T>(fn: (list: Arena[]) => T) {
  for (let i = 0; i < 7; i++) {
    const row = await cloudRead<Arena[]>(table, key),
      list = row?.state ?? [],
      value = fn(list);
    if (
      row
        ? await cloudCAS(table, key, row.revision, list)
        : await cloudInsert(table, key, list)
    )
      return value;
  }
  throw Error("Busy");
}
export function event(list: Arena[], id: unknown) {
  const a = list.find((a) => a.id === id);
  check(a, "Турнир не найден");
  return a;
}
function validate(room: Room, a: Arena, g: Board) {
  check(
    room.members?.inviteId === g.id &&
      room.members.w === g.w &&
      room.members.b === g.b &&
      room.clock?.control === a.control &&
      !room.rated,
    "Конфликт игровой комнаты",
  );
}
async function ensureRoom(a: Arena, g: Board) {
  let room = (await cloudRead<Room>("knightly_rooms", g.code))?.state;
  if (!room) {
    const fresh = newFriendlyRoom(g.code, g.id, g.w, g.b, a.control);
    if (
      await cloudInsert("knightly_rooms", g.code, {
        ...fresh,
        realtimeTopic: roomTopic(fresh),
      })
    )
      room = fresh;
    else room = (await cloudRead<Room>("knightly_rooms", g.code))?.state;
  }
  check(room, "Комната временно недоступна");
  validate(room, a, g);
  return room;
}
// Round assignments are committed before provisioning. Failed inserts are retried on refresh.
export async function sync(a: Arena, absent?: string) {
  const last = a.rounds.at(-1);
  if (!last || a.finished) return;
  const pending = last.boards.filter((g) => !g.score);
  const results = await Promise.all(
    pending.map(async (g) => {
      let r = await ensureRoom(a, g);
      if (absent === g.id && !r.aborted) {
        check(
          Date.now() - last.at >= 300000,
          "На подключение даётся пять минут",
        );
        r = await updateRoom(g.code, (room) => {
          validate(room, a, g);
          check(!isJoined(room), "Оба участника уже за доской");
          room.aborted = true;
          room.revision++;
          room.updatedAt = Date.now();
        });
      }
      if (r.aborted)
        return {
          id: g.id,
          technical: true,
          played: false,
          score: (r.members?.readyW
            ? "1-0"
            : r.members?.readyB
              ? "0-1"
              : "0-0") as Board["score"],
        };
      const o = outcome(r, Date.now());
      return o
        ? { id: g.id, score: o.result, played: r.moves.length >= 2 }
        : null;
    }),
  );
  if (!results.some(Boolean)) return;
  const next = await change((list) => {
    const current = event(list, a.id);
    if (current.finished || current.rounds.length !== a.rounds.length)
      return current;
    for (const result of results) {
      if (!result) continue;
      const board = current.rounds
        .at(-1)!
        .boards.find((b) => b.id === result.id);
      if (board && !board.score) Object.assign(board, result);
    }
    advance(current, Date.now());
    return current;
  });
  if (!next.finished && next.rounds.length > a.rounds.length)
    await Promise.all(
      next.rounds.at(-1)!.boards.map((g) => ensureRoom(next, g)),
    );
}
