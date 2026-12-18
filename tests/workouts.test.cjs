const test = require("node:test"),
  assert = require("node:assert/strict");
const w = require("../.test-build/lib/workouts.js"),
  c = require("../.test-build/lib/chess.js");
const blank = () => ({ tasks: [], results: [] });
const student = (id) => ({ role: "student", id, students: [] });
const roster = ["a", "b", "c"].map((id) => ({
  id,
  name: id,
  group: id === "c" ? "other" : "A",
}));
const coach = { role: "coach", id: "coach1", students: roster.slice(0, 2) };
const admin = { role: "admin", id: "admin", students: roster };
const data = {
  title: "Задача",
  prompt: "Мат в один",
  preset: "rook",
  scope: "one",
  target: "a",
  due: "2027-01-01",
  hint: "",
};
test("every preset is solvable and can be assigned", () => {
  const answers = [
    "a1a8",
    "e4d6",
    "d8h4",
    "g3g7",
    "c8g4",
    "a7a8r",
    "e1g1",
    "e2e4 g1f3 f1c4",
  ];
  assert.equal(w.library.length, 120);
  for (const [n, t] of w.library.slice(0, 8).entries()) {
    const book = blank();
    w.assign(book, admin, { ...data, preset: t.id }, "id");
    let record;
    for (const move of answers[n].split(" ")) {
      const r = w.attempt(
        book,
        student("a"),
        "id",
        move,
        record?.step ?? 0,
        111,
      );
      assert.ok(r.correct, t.id);
      record = r.record;
    }
    assert.equal(record.solved, 111);
  }
});
test("assignment scope, blocking other students and coaches, archive and restore", () => {
  const book = blank();
  assert.throws(() => w.assign(book, coach, { ...data, target: "c" }, "x"));
  assert.throws(() => w.assign(book, student("a"), data, "x"));
  w.assign(book, coach, { ...data, scope: "group", target: "A" }, "x");
  assert.deepEqual(book.tasks[0].audience, ["a", "b"]);
  assert.throws(() => w.attempt(book, student("c"), "x", "a1a8", 0, 1));
  assert.throws(() => w.archive(book, { ...coach, id: "stranger" }, "x", true));
  w.attempt(book, student("a"), "x", "a1a8", 0, 1);
  w.archive(book, coach, "x", true);
  assert.throws(() => w.attempt(book, student("b"), "x", "a1a8", 0, 1));
  w.archive(book, admin, "x", false);
  assert.equal(w.view(book, student("a")).practice[0].record.solved, 1);
  assert.equal(w.view(book, student("b")).practice[0].record.solved, undefined);
  assert.equal(w.view(book, coach).assigned[0].results[0].record.solved, 1);
});
test("wrong legal move keeps the position, illegal moves ignored, solved record is stable", () => {
  const book = blank(),
    u = student("a");
  assert.throws(() => w.attempt(book, u, "rook", "a1b3", 0, 100));
  assert.equal(book.results.length, 0);
  const miss = w.attempt(book, u, "rook", "a1a2", 0, 101);
  assert.equal(miss.correct, false);
  assert.equal(miss.record.fen, w.library[0].fen);
  w.attempt(book, u, "rook", "a1a8", 0, 102);
  const retry = w.attempt(book, u, "rook", "a1a8", 0, 103);
  assert.equal(retry.record.attempts, 2);
  assert.equal(retry.record.solved, 102);
});
test("line is server-only, auto reply, stale step rejected and resume works", () => {
  const book = blank(),
    u = student("a");
  w.assign(
    book,
    coach,
    {
      ...data,
      preset: "custom",
      goal: "line",
      fen: c.START_FEN,
      line: ["d2d4", "d7d5", "c2c4"],
    },
    "x",
  );
  const snapshot = () => w.view(book, u).practice[0];
  assert.ok(!JSON.stringify(snapshot()).includes("c2c4"));
  assert.equal(w.attempt(book, u, "x", "d2d4", 0, 1).correct, true);
  assert.equal(snapshot().record.step, 2);
  assert.equal(c.fromFEN(snapshot().record.fen).board[c.index("d5")], "bp");
  assert.throws(() => w.attempt(book, u, "x", "d2d4", 0, 2));
  assert.equal(w.attempt(book, u, "x", "c2c4", 2, 3).record.solved, 3);
});
test("reject impossible goals, illegal lines, bad dates and positions", () => {
  for (const extra of [
    { line: ["e2e5"] },
    { line: ["e2e4", "e7e5"] },
    { goal: "mate" },
    { fen: "bad" },
    { due: "2026-02-30", line: ["e2e4"] },
  ]) {
    assert.throws(() =>
      w.assign(
        blank(),
        admin,
        { ...data, preset: "custom", fen: c.START_FEN, goal: "line", ...extra },
        "x",
      ),
    );
  }
});
test("all new positions can be assigned and solved", () => {
  const bank = require("../lib/training-puzzles.json");
  assert.equal(new Set(w.library.map((t) => t.fen)).size, 120);
  for (const [i, x] of bank.entries()) {
    const t = w.library[i + 8],
      book = blank();
    w.assign(book, admin, { ...data, preset: t.id }, "task");
    for (let n = 0; n < x.line.length; n += 2) {
      const a = w.attempt(book, student("a"), "task", x.line[n], n, 10);
      assert.ok(a.correct, t.id);
      if (n === x.line.length - 1) {
        assert.ok(a.record.solved);
        if (x.kind === "two")
          assert.equal(c.status(c.fromFEN(a.record.fen)), "checkmate");
      }
    }
  }
});
test("daily rollover, consecutive days, duplicate, gap and privacy", () => {
  const b = blank(),
    u = student("a"),
    now = Date.parse("2026-12-18T19:00Z");
  const d = w.daily(now);
  assert.equal(d.id, "daily-2026-12-19");
  assert.throws(() => w.attempt(b, u, d.id, "", 0, now - 1));
  w.attempt(b, u, "rook", "a1a8", 0, now - 1);
  const t = w.library.find((t) => t.fen === d.fen);
  const moves =
    require("../lib/training-puzzles.json").find((x) => x.fen === t.fen)
      ?.line ?? t.line;
  for (let n = 0; n < moves.length; n += 2)
    w.attempt(b, u, d.id, moves[n], n, now);
  w.attempt(b, u, d.id, moves[0], 0, now);
  assert.deepEqual(w.stats(b, u, now), { xp: 40, active: true, streak: 2 });
  assert.equal(w.stats(b, u, now + 2 * 86400000).streak, 0);
  assert.equal(w.stats(b, student("b"), now).xp, 0);
  assert.ok(w.view(b, u, now).practice.every((t) => !("line" in t)));
});
