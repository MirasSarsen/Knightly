import type { Room } from "./online-room";
import { clockState, isJoined } from "./online-room";
import { fromFEN, status } from "./chess";
import type { TimeControl } from "./time-control";
export type Category = "blitz" | "rapid" | "classical";
export const categories: Category[] = ["blitz", "rapid", "classical"];
export const category = (control: TimeControl): Category =>
  control === "30+30"
    ? "classical"
    : control === "10+5" || control === "15+10"
      ? "rapid"
      : "blitz";
export type Result = "1-0" | "0-1" | "1/2-1/2";
export type GameRecord = {
  code: string;
  white: string;
  black: string;
  control: TimeControl;
  result: Result;
  reason: string;
  at: number;
  plies: number;
  rated: boolean;
  delta: number;
  whiteAfter: number;
  blackAfter: number;
};
export type RatingMatch = {
  id: string;
  code: string;
  white: string;
  black: string;
  control: TimeControl;
  at: number;
  cancelled?: boolean;
};
export type History = {
  games: GameRecord[];
  ratings: Record<string, Partial<Record<Category, number>>>;
  queue: { id: string; control: TimeControl; at: number }[];
  matches: RatingMatch[];
};
export const initialHistory = (): History => ({
  games: [],
  ratings: {},
  queue: [],
  matches: [],
});
export const rating = (h: History, id: string, c: Category) =>
  Object.hasOwn(h.ratings, id) ? (h.ratings[id][c] ?? 1200) : 1200;
export function eloDelta(w: number, b: number, result: Result) {
  const score = result === "1-0" ? 1 : result === "0-1" ? 0 : 0.5;
  return Math.round(32 * (score - 1 / (1 + 10 ** ((b - w) / 400))));
}
export function outcome(
  r: Room,
  now: number,
): { result: Result; reason: string; at: number } | null {
  if (!r.members || !r.clock || !isJoined(r) || r.aborted) return null;
  if (r.resigned)
    return {
      result: r.resigned === "w" ? "0-1" : "1-0",
      reason: "resign",
      at: r.updatedAt,
    };
  if (r.agreedDraw)
    return { result: "1/2-1/2", reason: "agreement", at: r.updatedAt };
  const history = r.fens.map((f) => fromFEN(f)),
    last = history[history.length - 1],
    s = status(last, history);
  if (s === "checkmate")
    return {
      result: last.turn === "w" ? "0-1" : "1-0",
      reason: s,
      at: r.updatedAt,
    };
  if (s !== "playing" && s !== "check")
    return { result: "1/2-1/2", reason: s, at: r.updatedAt };
  const clock = clockState(r, now);
  if (!clock?.flagged) return null;
  return {
    result: clock.timeoutDraw
      ? "1/2-1/2"
      : clock.flagged === "w"
        ? "0-1"
        : "1-0",
    reason: "timeout",
    at: (r.clock.since ?? now) + r.clock[clock.flagged],
  };
}
// A single CAS write commits the record and both ratings together. Room code is the idempotency key.
export function recordGame(h: History, r: Room, now: number) {
  const old = h.games.find((g) => g.code === r.code);
  if (old) return old;
  const o = outcome(r, now);
  if (!o || !r.members || !r.clock) return null;
  if (h.games.length >= 20000)
    throw Error("Архив заполнен. Обратитесь в академию.");
  const { w: white, b: black } = r.members,
    c = category(r.clock.control);
  const w = rating(h, white, c),
    b = rating(h, black, c);
  // Only automatically matched rooms count, not user-created invitations. Very short games are not rated.
  const rated =
    !!r.rated &&
    h.matches.some(
      (m) =>
        !m.cancelled &&
        m.code === r.code &&
        m.id === r.members?.inviteId &&
        m.white === white &&
        m.black === black &&
        m.control === r.clock?.control,
    ) &&
    r.moves.length >= 2 &&
    white !== black;
  const delta = rated ? eloDelta(w, b, o.result) : 0;
  const game: GameRecord = {
    code: r.code,
    white,
    black,
    control: r.clock.control,
    ...o,
    plies: r.moves.length,
    rated,
    delta,
    whiteAfter: w + delta,
    blackAfter: b - delta,
  };
  if (rated) {
    h.ratings = {
      ...h.ratings,
      [white]: {
        ...(Object.hasOwn(h.ratings, white) ? h.ratings[white] : {}),
        [c]: game.whiteAfter,
      },
      [black]: {
        ...(Object.hasOwn(h.ratings, black) ? h.ratings[black] : {}),
        [c]: game.blackAfter,
      },
    };
  }
  h.games.push(game);
  return game;
}
export function activeMatch(h: History, id: string) {
  const completed = new Set(h.games.map((g) => g.code));
  return h.matches.find(
    (m) =>
      !m.cancelled &&
      (m.white === id || m.black === id) &&
      !completed.has(m.code),
  );
}
export function enqueue(
  h: History,
  me: string,
  control: TimeControl,
  now: number,
  canPair: (id: string) => boolean,
  create: (other: string) => RatingMatch,
) {
  h.queue = h.queue.filter((q) => now - q.at < 60000 && q.id !== me);
  const active = activeMatch(h, me);
  if (active) return active;
  const opponent = h.queue.find(
    (q) =>
      q.control === control &&
      canPair(q.id) &&
      !activeMatch(h, q.id) &&
      h.matches.filter(
        (m) =>
          m.at > now - 86400000 &&
          ((m.white === me && m.black === q.id) ||
            (m.black === me && m.white === q.id)),
      ).length < 3,
  );
  if (!opponent) {
    if (h.queue.length >= 1000) throw Error("Очередь заполнена");
    h.queue.push({ id: me, control, at: now });
    return null;
  }
  if (h.matches.length >= 20000) throw Error("Архив матчей заполнен");
  const match = create(opponent.id);
  h.queue = h.queue.filter((q) => q.id !== opponent.id);
  h.matches.push(match);
  return match;
}
