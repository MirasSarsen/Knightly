import {
  randomUUID,
  randomInt,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { makeCompetition } from "./competition";
import { roomCode } from "./online-room";
import { isTimeControl, type TimeControl } from "./time-control";
export type Actor = {
  role: "coach" | "student" | "admin";
  id: string;
  name: string;
};
export type Board = {
  id: string;
  code: string;
  w: string;
  b: string;
  score?: "1-0" | "0-1" | "1/2-1/2" | "0-0";
  played?: boolean;
  technical?: boolean;
};
type Round = { at: number; boards: Board[]; bye?: string };
type Player = { id: string; name: string };
export type Arena = {
  id: string;
  owner: string;
  title: string;
  control: TimeControl;
  swiss: boolean;
  qualifying: boolean;
  limit: number;
  password?: string;
  players: Player[];
  rounds: Round[];
  count: number;
  finished?: number;
  certs: { player: string; number: string; at: number; revoked?: boolean }[];
};
export class ArenaError extends Error {}
export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ArenaError(message);
}
export const owns = (a: Arena, u: Actor) => a.owner === u.role + "-" + u.id;
export function standings(a: Arena) {
  const rows = a.players.map((p, seed) => ({
    ...p,
    seed,
    points: 0,
    wins: 0,
    buchholz: 0,
    balance: 0,
    bye: false,
    played: 0,
    peers: [] as string[],
  }));
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const round of a.rounds) {
    if (round.bye) {
      const p = byId.get(round.bye)!;
      p.bye = true;
      if (a.swiss) p.points++;
    }
    for (const g of round.boards) {
      const w = byId.get(g.w)!,
        b = byId.get(g.b)!;
      w.peers.push(b.id);
      b.peers.push(w.id);
      w.balance++;
      b.balance--;
      if (g.played) {
        w.played++;
        b.played++;
      }
      if (g.score === "1-0") {
        w.points++;
        w.wins++;
      }
      if (g.score === "0-1") {
        b.points++;
        b.wins++;
      }
      if (g.score === "1/2-1/2") {
        w.points += 0.5;
        b.points += 0.5;
      }
    }
  }
  for (const r of rows)
    r.buchholz = r.peers.reduce((n, id) => n + byId.get(id)!.points, 0);
  return rows.sort(
    (x, y) =>
      y.points - x.points ||
      y.buchholz - x.buchholz ||
      y.wins - x.wins ||
      x.seed - y.seed,
  );
}
function board(w: string, b: string): Board {
  return { id: "arena-" + randomUUID(), code: roomCode(), w, b };
}
// Exact minimum-cost matching over at most 16 players. No rematches.
function swissRound(a: Arena, at: number): Round {
  const rows = standings(a);
  const bye =
    rows.length % 2 ? [...rows].reverse().find((r) => !r.bye)?.id : undefined;
  const pool = rows.filter((p) => p.id !== bye);
  const cost = new Map<number, number>([[0, 0]]),
    choice = new Map<number, number>();
  function match(mask: number): number {
    const cached = cost.get(mask);
    if (cached !== undefined) return cached;
    const i = 31 - Math.clz32(mask & -mask),
      x = pool[i];
    let best = Infinity;
    for (let j = i + 1; j < pool.length; j++) {
      const y = pool[j];
      if (!(mask & (1 << j)) || x.peers.includes(y.id)) continue;
      const price =
        1000 * Math.abs(x.points - y.points) +
        Math.abs(x.balance + y.balance) * 4 +
        j -
        i +
        match(mask ^ (1 << i) ^ (1 << j));
      if (price < best) {
        best = price;
        choice.set(mask, j);
      }
    }
    cost.set(mask, best);
    return best;
  }
  let mask = (1 << pool.length) - 1;
  check(Number.isFinite(match(mask)), "Нет доступных пар");
  const boards: Board[] = [];
  while (mask) {
    const i = 31 - Math.clz32(mask & -mask),
      j = choice.get(mask)!,
      x = pool[i],
      y = pool[j];
    boards.push(x.balance > y.balance ? board(y.id, x.id) : board(x.id, y.id));
    mask ^= (1 << i) | (1 << j);
  }
  return { at, boards, bye };
}
export function advance(a: Arena, now: number) {
  if (a.finished || a.rounds.at(-1)?.boards.some((g) => !g.score)) return;
  if (a.rounds.length >= a.count) {
    a.finished = now;
    return;
  }
  if (a.swiss) {
    a.rounds.push(swissRound(a, now));
    return;
  }
  const games = makeCompetition(
    a.id,
    a.title,
    "round-robin",
    a.players.map((p) => ({ ...p, group: "" })),
    new Date(now).toISOString(),
  ).matches;
  const boards = games
    .filter((g) => g.round === a.rounds.length + 1)
    .map((g) => board(g.white, g.black));
  a.rounds.push({
    at: now,
    boards,
    bye: a.players.find(
      (p) => !boards.some((g) => g.w === p.id || g.b === p.id),
    )?.id,
  });
}
type Input = Record<string, unknown>;
export function createEvent(u: Actor, b: Input): Arena {
  check(
    u.role === "coach" || u.role === "student",
    "Создание доступно тренеру или ученику",
  );
  check(
    b.qualifying === false || (b.qualifying === true && u.role === "coach"),
    "Квалификационный турнир создаёт только тренер",
  );
  check(
    typeof b.title === "string" &&
      b.title.trim().length >= 3 &&
      b.title.length <= 70,
    "Название от 3 до 70 символов",
  );
  check(
    isTimeControl(b.control) && typeof b.swiss === "boolean",
    "Проверьте формат и контроль",
  );
  check(
    typeof b.limit === "number" &&
      Number.isInteger(b.limit) &&
      b.limit >= 2 &&
      b.limit <= 16,
    "От 2 до 16 участников",
  );
  const id = randomUUID(),
    password = b.password ?? "";
  check(
    typeof password === "string" &&
      (!password || (password.length >= 6 && password.length <= 64)),
    "Пароль от 6 до 64 символов",
  );
  return {
    id,
    title: b.title.trim(),
    owner: u.role + "-" + u.id,
    qualifying: b.qualifying,
    control: b.control,
    swiss: b.swiss,
    limit: b.limit,
    password: password
      ? scryptSync(password, id, 32).toString("hex")
      : undefined,
    players: u.role === "student" ? [{ id: u.id, name: u.name }] : [],
    rounds: [],
    certs: [],
    count: 0,
  };
}
export function editEvent(a: Arena, u: Actor, b: Input, now: number) {
  const owner = owns(a, u);
  if (b.action === "issue" || b.action === "revoke") {
    check(
      owner && u.role === "coach" && a.qualifying && a.finished,
      "Выдача доступна тренеру после завершения турнира",
    );
    const p = standings(a).find((p) => p.id === b.player);
    check(
      p && p.played > 0,
      "Нужна хотя бы одна сыгранная партия с ходами обоих участников",
    );
    const existing = a.certs.find((c) => c.player === p.id);
    if (b.action === "revoke") {
      check(existing, "Сертификат не найден");
      existing.revoked = true;
    } else if (!existing)
      a.certs.push({
        player: p.id,
        number: randomBytes(16).toString("hex"),
        at: now,
      });
    else check(!existing.revoked, "Сертификат отозван");
    return;
  }
  check(!a.rounds.length, "Турнир уже начался");
  if (b.action === "start") {
    check(owner, "Только организатор может начать турнир");
    const n = a.players.length;
    check(n >= 2, "Нужно минимум два участника");
    for (let i = n - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [a.players[i], a.players[j]] = [a.players[j], a.players[i]];
    }
    a.count = a.swiss
      ? n === 3
        ? 2
        : Math.min(Math.ceil(Math.log2(n)), Math.floor(n / 2))
      : n - 1 + (n % 2);
    advance(a, now);
    return;
  }
  check(u.role === "student", "Участвовать могут только ученики");
  if (b.action === "leave") {
    check(!owner, "Организатор может отменить турнир");
    a.players = a.players.filter((p) => p.id !== u.id);
    return;
  }
  check(b.action === "join", "Неизвестная операция");
  if (a.players.some((p) => p.id === u.id)) return;
  check(a.players.length < a.limit, "Мест больше нет");
  if (a.password)
    check(
      typeof b.password === "string" &&
        b.password.length <= 64 &&
        timingSafeEqual(
          scryptSync(b.password, a.id, 32),
          Buffer.from(a.password, "hex"),
        ),
      "Неверный пароль",
    );
  a.players.push({ id: u.id, name: u.name });
}
export function summary(a: Arena, u: Actor) {
  return {
    id: a.id,
    title: a.title,
    control: a.control,
    swiss: a.swiss,
    qualifying: a.qualifying,
    limit: a.limit,
    locked: !!a.password,
    owner: owns(a, u),
    hasCertificate:
      u.role === "student" &&
      a.certs.some((c) => c.player === u.id && !c.revoked),
    joined: u.role === "student" && a.players.some((p) => p.id === u.id),
    size: a.players.length,
    round: a.rounds.length,
    count: a.count,
    finished: a.finished,
  };
}
export function detail(a: Arena, u: Actor) {
  const rows = standings(a);
  return {
    ...summary(a, u),
    rows: rows.map(({ id, name, points, buchholz, wins, played }) => {
      const cert = a.certs.find((c) => c.player === id);
      return {
        id,
        name,
        points,
        buchholz,
        wins,
        played,
        me: u.role === "student" && u.id === id,
        cert:
          cert && (owns(a, u) || (u.role === "student" && u.id === id))
            ? { number: cert.number, revoked: cert.revoked }
            : null,
      };
    }),
    rounds: a.rounds.map((r) => ({
      at: r.at,
      bye: r.bye,
      boards: r.boards.map(({ id, w, b, score, technical }) => ({
        id,
        w,
        b,
        score,
        technical,
        mine: u.role === "student" && (u.id === w || u.id === b),
      })),
    })),
  };
}
export type ArenaView = ReturnType<typeof detail>;
export type Lobby = {
  role: Actor["role"];
  events: ReturnType<typeof summary>[];
  event: ArenaView | null;
};
