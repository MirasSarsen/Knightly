import { cloudEnabled, cloudRead, cloudInsert, cloudCAS } from "./cloud-store";
import {
  initialHistory,
  recordGame,
  outcome,
  type History,
} from "./game-history";
import type { Room } from "./online-room";
const table = "knightly_progress" as const,
  id = "game-history-v1";
export async function readHistory() {
  if (!cloudEnabled()) throw Error("Подключите Supabase");
  return (await cloudRead<History>(table, id))?.state ?? initialHistory();
}
export async function changeHistory<T>(fn: (h: History) => T): Promise<T> {
  if (!cloudEnabled()) throw Error("Подключите Supabase");
  for (let attempt = 0; attempt < 8; attempt++) {
    const row = await cloudRead<History>(table, id),
      h = row?.state ?? initialHistory(),
      result = fn(h);
    if (
      row
        ? await cloudCAS(table, id, row.revision, h)
        : await cloudInsert(table, id, h)
    )
      return result;
  }
  throw Error("Архив занят. Повторите попытку.");
}
export async function archiveFinished(r: Room, now = Date.now()) {
  if (!r.members || !outcome(r, now)) return;
  const h = await readHistory();
  if (h.games.some((g) => g.code === r.code)) return;
  await changeHistory((state) => recordGame(state, r, now));
  if (r.members.inviteId.startsWith("arena-")) {
    const { events, sync } = await import("./arena-store");
    const a = (await events()).find(
      (a) =>
        !a.finished &&
        a.rounds
          .at(-1)
          ?.boards.some((g) => g.id === r.members?.inviteId && !g.score),
    );
    if (a) await sync(a);
  }
}
