const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const H = require("../.test-build/lib/game-history.js"),
  R = require("../.test-build/lib/online-room.js"),
  C = require("../.test-build/lib/chess.js");
const move = (from, to) => ({ from: C.index(from), to: C.index(to) });
function fixture(rated = true, control = "3+2") {
  const h = H.initialHistory(),
    r = R.newFriendlyRoom(
      "AABB112233",
      "match",
      "a",
      "b",
      control,
      1000,
      rated,
    );
  if (rated)
    h.matches.push({
      id: "match",
      code: r.code,
      white: "a",
      black: "b",
      control,
      at: 1000,
    });
  R.readyFriendly(r, "a", 2000);
  R.readyFriendly(r, "b", 2000);
  return { h, r };
}
function twoMoves(r) {
  R.playRoom(r, r.white, r.revision, move("e2", "e4"), 3000);
  R.playRoom(r, r.black, r.revision, move("e7", "e5"), 4000);
}
test("rating categories and Elo at equal or unequal ratings", () => {
  assert.equal(H.category("3+2"), "blitz");
  assert.equal(H.category("15+10"), "rapid");
  assert.equal(H.category("30+30"), "classical");
  assert.equal(H.eloDelta(1200, 1200, "1-0"), 16);
  assert.equal(H.eloDelta(1200, 1200, "0-1"), -16);
  assert.equal(H.eloDelta(1200, 1200, "1/2-1/2"), 0);
  assert.ok(H.eloDelta(1000, 1400, "1-0") > 16);
});
test("rating result commits once and stays isolated by category", () => {
  const { h, r } = fixture();
  twoMoves(r);
  assert.equal(H.recordGame(h, r, 4000), null);
  R.resignRoom(r, r.black, r.revision, 5000);
  const g = H.recordGame(h, r, 6000);
  assert.equal(g.result, "1-0");
  assert.equal(g.at, 5000);
  assert.equal(H.rating(h, "a", "blitz"), 1216);
  assert.equal(H.rating(h, "b", "blitz"), 1184);
  assert.equal(H.rating(h, "a", "rapid"), 1200);
  assert.equal(H.recordGame(h, r, 99999), g);
  assert.equal(h.games.length, 1);
  R.readyFriendly(r, "a", 99999);
  assert.equal(r.updatedAt, 5000);
});
test("friendly games, fabricated rated flag and very short games never change Elo", () => {
  for (const mode of ["friendly", "fabricated", "short"]) {
    const { h, r } = fixture(mode !== "friendly");
    if (mode === "fabricated") h.matches = [];
    if (mode !== "short") twoMoves(r);
    R.resignRoom(r, r.white, r.revision, 5000);
    const g = H.recordGame(h, r, 5000);
    assert.equal(g.rated, false);
    assert.equal(g.delta, 0);
    assert.equal(H.rating(h, "a", "blitz"), 1200);
  }
});
test("mate, agreed draw and timeout derive results from server position", () => {
  let { h, r } = fixture();
  for (const [i, [f, t]] of [
    ["f2", "f3"],
    ["e7", "e5"],
    ["g2", "g4"],
    ["d8", "h4"],
  ].entries())
    R.playRoom(
      r,
      i % 2 ? r.black : r.white,
      r.revision,
      move(f, t),
      3000 + i * 1000,
    );
  assert.equal(H.recordGame(h, r, 7000).result, "0-1");
  ({ h, r } = fixture());
  twoMoves(r);
  R.drawRoom(r, r.white, r.revision, "offer-draw", 5000);
  R.drawRoom(r, r.black, r.revision, "accept-draw", 6000);
  assert.equal(H.recordGame(h, r, 6000).result, "1/2-1/2");
  ({ h, r } = fixture());
  twoMoves(r);
  const expiry = r.clock.since + r.clock.w;
  assert.equal(H.outcome(r, expiry - 1), null);
  assert.equal(H.recordGame(h, r, expiry + 50).at, expiry);
  assert.equal(h.games[0].result, "0-1");
});
test("queue matches only compatible eligible players, keeps one active match and expires old entries", () => {
  const h = H.initialHistory();
  const make = (peer) => ({
    id: "m",
    code: "AABB112233",
    white: "b",
    black: peer,
    control: "3+2",
    at: 3000,
  });
  assert.equal(
    H.enqueue(h, "a", "3+2", 1000, () => true, make),
    null,
  );
  assert.equal(
    H.enqueue(h, "c", "5+0", 2000, () => true, make),
    null,
  );
  assert.equal(
    H.enqueue(h, "b", "3+2", 3000, () => false, make),
    null,
  );
  assert.equal(
    H.enqueue(h, "b", "3+2", 4000, (p) => p === "a", make).black,
    "a",
  );
  assert.equal(H.activeMatch(h, "a").id, "m");
  assert.equal(H.enqueue(h, "b", "5+0", 5000, () => true, make).id, "m");
  assert.equal(h.matches.length, 1);
  assert.equal(
    H.enqueue(h, "d", "5+0", 65000, () => true, make),
    null,
  );
  assert.equal(h.queue.length, 1);
});
test("aborted room cannot be opened or archived", () => {
  const { r } = fixture();
  r.aborted = true;
  assert.equal(H.outcome(r, 999999), null);
  assert.throws(() => R.readyFriendly(r, "a"));
  assert.throws(() => R.playRoom(r, r.white, r.revision, move("e2", "e4")));
});
function load(file, mocks) {
  const js = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const mod = { exports: {} };
  new Function("require", "module", "exports", js)(
    (id) => (id in mocks ? mocks[id] : require(id)),
    mod,
    mod.exports,
  );
  return mod.exports;
}
test("history API checks membership and ownership, never reveals room tokens", async () => {
  const { h, r } = fixture();
  twoMoves(r);
  R.resignRoom(r, r.black, r.revision, 5000);
  H.recordGame(h, r, 5000);
  let me = null;
  const route = load("app/api/chess/history/route.ts", {
    "@/lib/premium-access": { paidStudentId: async () => me },
    "@/lib/store": { readAcademy: async () => ({ students: [] }) },
    "@/lib/league": { shortName: () => "" },
    "@/lib/cloud-store": { cloudMemberRooms: async () => [r] },
    "@/lib/game-history-store": {
      readHistory: async () => h,
      archiveFinished: async () => {},
    },
    "@/lib/game-history": H,
    "@/lib/online-store": { readRoom: async () => r },
  });
  const request = () =>
    new Request("https://test.invalid/api/chess/history?code=" + r.code);
  assert.equal((await route.GET(request())).status, 403);
  me = "c";
  assert.equal((await route.GET(request())).status, 404);
  me = "a";
  const data = await (await route.GET(request())).json();
  assert.equal(data.color, "w");
  assert.equal(data.moves.length, 2);
  assert.ok(!JSON.stringify(data).includes(r.white));
  assert.ok(!JSON.stringify(data).includes(r.black));
  const list = await (
    await route.GET(new Request("https://test.invalid/api/chess/history"))
  ).json();
  assert.equal(list.total, 1);
  assert.equal(list.wins, 1);
  assert.equal(list.ratings[0].value, 1216);
});
test("matchmaking route uses authenticated player, rejects cross-origin and outsider opening", async () => {
  const h = H.initialHistory();
  let me = null,
    origin = true,
    room,
    eligible = true;
  const route = load("app/api/chess/matchmaking/route.ts", {
    "@/lib/auth": { sameOrigin: () => origin },
    "@/lib/premium-access": { paidStudentId: async () => me },
    "@/lib/store": { readAcademy: async () => ({}) },
    "@/lib/progress-store": { getProgress: async () => ({}) },
    "@/lib/league-store": { readSocial: async () => ({ suspended: [] }) },
    "@/lib/league": { canChat: () => eligible },
    "@/lib/game-history": H,
    "@/lib/game-history-store": {
      readHistory: async () => h,
      changeHistory: async (fn) => fn(h),
      archiveFinished: async () => {},
    },
    "@/lib/online-room": R,
    "@/lib/online-store": {
      readRoom: async () => {
        if (!room) throw new R.RoomError("missing", 404);
        return room;
      },
      updateRoom: async (code, fn) => {
        fn(room);
        return room;
      },
      openFriendlyRoom: async (i, who) => {
        assert.equal(i.rated, true);
        room ??= R.newFriendlyRoom(
          i.code,
          i.id,
          i.white,
          i.black,
          i.control,
          Date.now(),
          true,
        );
        R.readyFriendly(room, who);
        return { room, token: R.memberToken(room, who) };
      },
    },
    "@/lib/time-control": require("../.test-build/lib/time-control.js"),
  });
  const post = (b) =>
    route.POST(
      new Request("https://test.invalid/api/chess/matchmaking", {
        method: "POST",
        body: JSON.stringify(b),
      }),
    );
  assert.equal((await route.GET()).status, 403);
  me = "a";
  origin = false;
  assert.equal((await post({ action: "join", control: "3+2" })).status, 403);
  origin = true;
  assert.equal((await post({ action: "join", control: "99+99" })).status, 400);
  assert.equal(
    (await (await post({ action: "join", control: "3+2", id: "c" })).json())
      .waiting,
    true,
  );
  me = "b";
  const matched = await (await post({ action: "join", control: "3+2" })).json();
  assert.ok(matched.match.id);
  assert.equal(h.matches.length, 1);
  me = "c";
  assert.equal(
    (await post({ action: "open", id: matched.match.id })).status,
    404,
  );
  me = "a";
  eligible = false;
  assert.equal(
    (await post({ action: "open", id: matched.match.id })).status,
    403,
  );
  eligible = true;
  const first = await (
    await post({ action: "open", id: matched.match.id })
  ).json();
  assert.equal(first.room.rated, true);
  assert.equal(first.room.joined, false);
  me = "b";
  const second = await (
    await post({ action: "open", id: matched.match.id })
  ).json();
  assert.equal(second.room.joined, true);
  assert.notEqual(first.token, second.token);
  h.matches[0].at -= 121000;
  assert.equal((await (await route.GET()).json()).match.canCancel, false);
  eligible = false;
  assert.equal(
    (await post({ action: "open", id: matched.match.id })).status,
    200,
  );
  assert.ok(!JSON.stringify(second).includes(first.token));
});
