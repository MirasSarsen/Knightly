const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  createEvent,
  editEvent,
  advance,
  standings,
  detail,
} = require("../.test-build/lib/arena.js");
const coach = { role: "coach", id: "coach", name: "Trainer" };
const player = (i) => ({ role: "student", id: "s" + i, name: "Player " + i });
const options = {
  title: "Cup",
  qualifying: true,
  limit: 16,
  swiss: true,
  control: "3+2",
};
function start(n, swiss) {
  const a = createEvent(coach, { ...options, swiss });
  for (let i = 0; i < n; i++) editEvent(a, player(i), { action: "join" }, 100);
  editEvent(a, coach, { action: "start" }, 200);
  return a;
}
for (const swiss of [true, false])
  test(
    (swiss ? "Swiss" : "Round robin") +
      " unique pairs and complete standings for 2–16 entrants",
    () => {
      for (let n = 2; n <= 16; n++) {
        const a = start(n, swiss),
          pairs = new Set(),
          byes = new Set();
        while (!a.finished) {
          const round = a.rounds.at(-1),
            seen = new Set();
          if (round.bye) {
            assert.ok(!byes.has(round.bye));
            byes.add(round.bye);
            seen.add(round.bye);
          }
          for (const g of round.boards) {
            const key = [g.w, g.b].sort().join("|");
            assert.ok(!pairs.has(key));
            pairs.add(key);
            seen.add(g.w);
            seen.add(g.b);
            g.score = ["1-0", "0-1", "1/2-1/2"][pairs.size % 3];
          }
          assert.equal(seen.size, n);
          advance(a, 400);
        }
        if (!swiss) assert.equal(pairs.size, (n * (n - 1)) / 2);
        assert.equal(
          standings(a).reduce((s, p) => s + p.points, 0),
          pairs.size + (swiss ? byes.size : 0),
        );
      }
    },
  );
test("Only coach can create qualifying event; host cannot start another event", () => {
  for (const role of ["admin", "student"])
    assert.throws(() => createEvent({ ...coach, role }, options));
  const a = createEvent(player(1), {
    ...options,
    qualifying: false,
    password: "example",
  });
  assert.throws(() =>
    editEvent(a, player(2), { action: "join", password: "bad" }, 100),
  );
  editEvent(a, player(2), { action: "join", password: "example" }, 100);
  assert.throws(() => editEvent(a, coach, { action: "start" }, 100));
  editEvent(a, player(1), { action: "start" }, 100);
  assert.throws(() => editEvent(a, player(3), { action: "join" }, 100));
  assert.ok(!JSON.stringify(detail(a, player(3))).includes(a.password));
  assert.ok(
    !JSON.stringify(detail(a, player(3))).includes(a.rounds[0].boards[0].code),
  );
});
test("No early advance, no certificates for byes or forfeits, single issue and permanent revocation", () => {
  const a = start(2, false),
    g = a.rounds[0].boards[0];
  advance(a, 300);
  assert.ok(!a.finished);
  const issue = { action: "issue", player: g.w };
  assert.throws(() => editEvent(a, coach, issue, 400));
  g.score = "1-0";
  advance(a, 500);
  assert.throws(() => editEvent(a, coach, issue, 600));
  g.played = true;
  assert.throws(() => editEvent(a, { ...coach, id: "other" }, issue, 600));
  editEvent(a, coach, issue, 700);
  editEvent(a, coach, issue, 800);
  assert.equal(a.certs.length, 1);
  assert.equal(a.certs[0].at, 700);
  assert.ok(!JSON.stringify(detail(a, player(7))).includes(a.certs[0].number));
  editEvent(a, coach, { ...issue, action: "revoke" }, 900);
  assert.throws(() => editEvent(a, coach, issue, 1000));
});
