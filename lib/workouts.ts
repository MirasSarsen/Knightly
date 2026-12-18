import {
  apply,
  fromFEN,
  toFEN,
  legalMoves,
  other,
  inCheck,
  square,
  status,
  type Move,
  type Position,
} from "./chess";
import type { Student } from "./academy";

type Goal = "mate" | "queen" | "line";
type Puzzle = {
  id: string;
  title: string;
  prompt: string;
  fen: string;
  hint: string;
  goal: Goal;
  line?: string[];
};
const mate = "Поставьте мат в один ход.";
export const library: Puzzle[] = [
  {
    id: "rook",
    title: "Последняя горизонталь",
    goal: "mate",
    prompt: mate,
    fen: "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1",
    hint: "Пешки закрыли королю путь. Найдите шах ладьёй по восьмой горизонтали.",
  },
  {
    id: "knight",
    title: "Прыжок коня",
    goal: "queen",
    prompt: "Заберите ферзя соперника за один ход.",
    fen: "6k1/8/3q4/8/4N3/8/8/6K1 w - - 0 1",
    hint: "Конь с e4 может перепрыгнуть через соседние поля.",
  },
  {
    id: "fool",
    title: "Слабая диагональ",
    goal: "mate",
    prompt: mate,
    fen: "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2",
    hint: "Пешки f и g ушли вперёд. Используйте ферзя и диагональ к e1.",
  },
  {
    id: "guard",
    title: "Под защитой короля",
    goal: "mate",
    prompt: mate,
    fen: "7k/8/5K2/8/8/6Q1/8/8 w - - 0 1",
    hint: "Белый король защищает поле g7.",
  },
  {
    id: "bishop",
    title: "Дальняя цель",
    goal: "queen",
    prompt: "Возьмите белого ферзя.",
    fen: "2b3k1/8/8/8/6Q1/8/8/1K6 b - - 0 1",
    hint: "Проследите диагональ от слона на c8.",
  },
  {
    id: "promotion",
    title: "Превращение",
    goal: "mate",
    prompt: mate,
    fen: "6k1/P4ppp/8/8/8/8/8/6K1 w - - 0 1",
    hint: "Превратите пешку в фигуру, которая бьёт по горизонтали.",
  },
  {
    id: "castle",
    title: "Защитите короля",
    goal: "line",
    prompt: "Выполните короткую рокировку за белых.",
    fen: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 3",
    line: ["e1g1"],
    hint: "Передвиньте короля на два поля в сторону ладьи h1.",
  },
  {
    id: "opening",
    title: "Итальянская партия",
    goal: "line",
    prompt:
      "Сыграйте начало итальянской партии. Сначала займите центр королевской пешкой на два поля, затем атакуйте e5 конём и выведите слона на c4.",
    fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    line: ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4"],
    hint: "Порядок белых ходов — e4, затем конь f3 и слон c4.",
  },
];
import bank from "./training-puzzles.json";
import { tier } from "./training";
const themes: Record<string, [string, string]> = {
  queen: ["Заберите ферзя", "Сыграйте ход, который берёт ферзя соперника."],
  mate: ["Мат в один ход", "Поставьте мат одним ходом."],
  fork: [
    "Вилка конём",
    "Дайте шах конём и после ответа короля заберите этим конём ферзя.",
  ],
  two: [
    "Мат в два хода",
    "Дайте шах с единственным ответом. Следующим ходом поставьте мат.",
  ],
};
const counts = new Map<string, number>();
for (const { kind, fen, line } of bank) {
  const n = (counts.get(kind) ?? 0) + 1;
  counts.set(kind, n);
  const [title, prompt] = themes[kind];
  const goal = kind === "queen" || kind === "mate" ? kind : "line";
  library.push({
    id: kind + "-" + n,
    title: title + " · " + n,
    prompt,
    fen,
    goal,
    line: goal === "line" ? line : undefined,
    hint: "Начните с фигуры на " + line[0].slice(0, 2) + ".",
  });
}
const day = (ms: number) => Math.floor((ms + 18000000) / 86400000);
export function daily(now: number) {
  const d = day(now);
  return {
    ...library[(((d * 37) % library.length) + library.length) % library.length],
    id: "daily-" + new Date(d * 86400000).toISOString().slice(0, 10),
  };
}
const points = (id: string) =>
  id.startsWith("daily-")
    ? 30
    : library.some((p) => p.id === id)
      ? 10 + 5 * tier(id)
      : 15;
export function stats(book: Book, u: User, now: number) {
  const days = new Set<number>(),
    seen = new Set<string>();
  let xp = 0,
    streak = 0;
  for (const r of book.results) {
    if (r.student !== u.id || !r.record.solved || seen.has(r.id)) continue;
    seen.add(r.id);
    xp += points(r.id);
    days.add(day(r.record.solved));
  }
  const today = day(now);
  for (let d = days.has(today) ? today : today - 1; days.has(d); d--) streak++;
  return { xp, streak, active: days.has(today) };
}
type Assignment = Puzzle & {
  owner: string;
  due: string;
  audience: string[];
  archived?: boolean;
};
type RecordRow = {
  attempts: number;
  step: number;
  fen: string;
  solved?: number;
  last?: string;
};
export type Book = {
  tasks: Assignment[];
  results: { id: string; student: string; record: RecordRow }[];
};
export type User = {
  role: "admin" | "coach" | "student";
  id: string;
  students: Pick<Student, "id" | "name" | "group">[];
};
export class PracticeError extends Error {}
export function ensure(v: unknown, msg: string): asserts v {
  if (!v) throw new PracticeError(msg);
}
export function code(m: Move) {
  return square(m.from) + square(m.to) + (m.promotion || "");
}
export function position(fen: string) {
  let p: Position;
  try {
    p = fromFEN(fen);
  } catch {
    throw new PracticeError(
      "Проверьте позицию FEN. На доске должны быть оба короля.",
    );
  }
  ensure(
    !inCheck(p, other(p.turn)) &&
      !p.board.some((v, i) => v?.[1] === "p" && (i < 8 || i > 55)) &&
      ["playing", "check"].includes(status(p)),
    "Из этой позиции нельзя начать задание.",
  );
  return p;
}
function valid(p: Position, m: Move, goal: Goal) {
  return goal === "mate"
    ? status(apply(p, m)) === "checkmate"
    : p.board[m.to]?.[1] === "q";
}
function text(v: unknown, max: number, required = true) {
  ensure(
    typeof v === "string" && v.trim().length <= max && (!required || v.trim()),
    "Заполните поля задания",
  );
  return v.trim();
}
const owner = (u: User) => u.role + ":" + u.id;
function manages(u: User, t: Assignment) {
  return u.role === "admin" || (u.role === "coach" && t.owner === owner(u));
}
export function assign(
  book: Book,
  u: User,
  input: Record<string, unknown>,
  id: string,
) {
  ensure(u.role !== "student", "Только для сотрудников");
  ensure(book.tasks.length < 500, "Достигнут лимит заданий");
  const title = text(input.title, 100),
    prompt = text(input.prompt, 600),
    hint = text(input.hint, 240, false),
    due = text(input.due, 10, false);
  ensure(
    !due ||
      (/^\d{4}-\d{2}-\d{2}$/.test(due) &&
        Number.isFinite(Date.parse(due)) &&
        new Date(due).toISOString().slice(0, 10) === due),
    "Проверьте дату",
  );
  const audience = u.students
    .filter(
      (s) =>
        input.scope === "all" ||
        (input.scope === "group" && s.group === input.target) ||
        (input.scope === "one" && s.id === input.target),
    )
    .map((s) => s.id);
  ensure(audience.length, "Выберите учеников из своего списка");
  const preset = library.find((t) => t.id === input.preset);
  const fen = preset?.fen ?? text(input.fen, 160);
  const p = position(fen);
  const goal = preset?.goal ?? input.goal;
  ensure(
    goal === "mate" || goal === "line" || goal === "queen",
    "Выберите цель",
  );
  const line = preset?.line ?? input.line;
  if (goal === "line") {
    ensure(
      Array.isArray(line) && line.length % 2 === 1 && line.length <= 11,
      "Закончите показ решения ходом ученика (до 6 ходов ученика).",
    );
    let next = p;
    for (const step of line) {
      const move = legalMoves(next).find((m) => code(m) === step);
      ensure(
        move && ["playing", "check"].includes(status(next)),
        "В решении есть недопустимый ход",
      );
      next = apply(next, move);
    }
  } else
    ensure(
      legalMoves(p).some((m) => valid(p, m, goal)),
      "В этой позиции нет хода, который решает задачу.",
    );
  book.tasks.unshift({
    id,
    title,
    prompt,
    hint,
    due,
    fen: toFEN(p),
    goal,
    line: goal === "line" ? (line as string[]) : undefined,
    owner: owner(u),
    audience,
  });
}
export function archive(book: Book, u: User, id: unknown, archived: unknown) {
  const t = book.tasks.find((x) => x.id === id);
  ensure(
    t && manages(u, t) && typeof archived === "boolean",
    "Нет доступа к заданию",
  );
  t.archived = archived;
}
const blank = (p: Puzzle): RecordRow => ({ fen: p.fen, step: 0, attempts: 0 });
export function attempt(
  book: Book,
  u: User,
  id: unknown,
  move: unknown,
  step: unknown,
  now: number,
) {
  ensure(u.role === "student", "Нужен вход ученика");
  const puzzle =
    (id === daily(now).id ? daily(now) : undefined) ??
    library.find((t) => t.id === id) ??
    book.tasks.find(
      (t) => t.id === id && !t.archived && t.audience.includes(u.id),
    );
  ensure(puzzle, "Задание недоступно. Обновите список заданий.");
  const entry = book.results.find((r) => r.id === id && r.student === u.id);
  const record = entry?.record ?? blank(puzzle);
  if (record.solved) return { correct: true, record };
  ensure(step === record.step, "Позиция уже изменилась. Обновите страницу.");
  const p = fromFEN(record.fen),
    m = legalMoves(p).find((m) => code(m) === move);
  ensure(m, "Эта фигура так ходить не может.");
  const correct =
    puzzle.goal === "line"
      ? puzzle.line![record.step] === move
      : valid(p, m, puzzle.goal);
  record.attempts++;
  record.last = code(m);
  if (correct) {
    let next = apply(p, m);
    const reply = puzzle.line?.[record.step + 1];
    if (reply) {
      const response = legalMoves(next).find((m) => code(m) === reply);
      ensure(response, "Попросите тренера проверить задание");
      next = apply(next, response);
      record.step += 2;
    } else record.solved = now;
    record.fen = toFEN(next);
  }
  if (!entry) book.results.push({ id: puzzle.id, student: u.id, record });
  return { correct, record };
}
const publicPuzzle = (p: Puzzle) => ({
  id: p.id,
  title: p.title,
  prompt: p.prompt,
  fen: p.fen,
  hint: p.hint,
});
export function view(book: Book, u: User, now = Date.now()) {
  const student = u.role === "student";
  const own = new Map(
    book.results.filter((r) => r.student === u.id).map((r) => [r.id, r.record]),
  );
  const tasks = book.tasks.filter((t) =>
    student ? !t.archived && t.audience.includes(u.id) : manages(u, t),
  );
  const practice = student
    ? [...tasks, ...library, daily(now)].map((p) => ({
        ...publicPuzzle(p),
        xp: points(p.id),
        due: "due" in p ? String(p.due) : "",
        homework: "audience" in p,
        record: own.get(p.id) ?? blank(p),
      }))
    : [];
  const assigned = student
    ? []
    : tasks.map((t) => {
        const records = new Map(
          book.results
            .filter((r) => r.id === t.id)
            .map((r) => [r.student, r.record]),
        );
        const results = u.students
          .filter((s) => t.audience.includes(s.id))
          .map((s) => ({ ...s, record: records.get(s.id) }));
        return {
          ...publicPuzzle(t),
          due: t.due,
          archived: !!t.archived,
          results,
        };
      });
  return {
    role: u.role,
    practice,
    stats: stats(book, u, now),
    assigned,
    students: student ? [] : u.students,
    presets: student ? [] : library.map(publicPuzzle),
  };
}
export type WorkoutData = ReturnType<typeof view>;
