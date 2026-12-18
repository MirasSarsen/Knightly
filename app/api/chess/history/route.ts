import { paidStudentId } from "@/lib/premium-access";
import { readAcademy } from "@/lib/store";
import { shortName } from "@/lib/league";
import { cloudMemberRooms } from "@/lib/cloud-store";
import { readHistory, archiveFinished } from "@/lib/game-history-store";
import { categories, category, rating } from "@/lib/game-history";
import { readRoom } from "@/lib/online-store";
import type { Room } from "@/lib/online-room";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET(req: Request) {
  try {
    const me = await paidStudentId();
    if (!me)
      return reply({ error: "Требуется оплаченный аккаунт ученика" }, 403);
    const code = new URL(req.url).searchParams.get("code");
    if (code) {
      if (!/^[A-F0-9]{10}$/.test(code))
        return reply({ error: "Партия не найдена" }, 404);
      const h = await readHistory(),
        g = h.games.find(
          (g) => g.code === code && (g.white === me || g.black === me),
        );
      if (!g) return reply({ error: "Партия не найдена" }, 404);
      const r = await readRoom(code);
      if (r.members?.w !== g.white || r.members?.b !== g.black)
        return reply({ error: "Партия не найдена" }, 404);
      return reply({
        fens: r.fens,
        moves: r.moves,
        color: g.white === me ? "w" : "b",
      });
    }
    // Reconcile recent rooms, including flags that fell when neither browser was open.
    const rooms = await cloudMemberRooms<Room>(me);
    let h = await readHistory();
    const known = new Set(h.games.map((g) => g.code));
    for (const r of rooms.sort((a, b) => a.updatedAt - b.updatedAt)) {
      if (
        r.members &&
        (r.members.w === me || r.members.b === me) &&
        !known.has(r.code)
      ) {
        await archiveFinished(r);
        known.add(r.code);
      }
    }
    h = await readHistory();
    const db = await readAcademy(),
      games = h.games
        .filter((g) => g.white === me || g.black === me)
        .sort((a, b) => b.at - a.at);
    const own = (g: (typeof games)[number]) => g.white === me;
    return reply({
      ratings: categories.map((c) => ({
        category: c,
        value: rating(h, me, c),
        history: h.games
          .filter(
            (g) =>
              (g.white === me || g.black === me) &&
              g.rated &&
              category(g.control) === c,
          )
          .slice(-100)
          .map((g) => (own(g) ? g.whiteAfter : g.blackAfter)),
      })),
      total: games.length,
      wins: games.filter((g) => g.result === (own(g) ? "1-0" : "0-1")).length,
      draws: games.filter((g) => g.result === "1/2-1/2").length,
      games: games.slice(0, 100).map((g) => {
        const other = db.students.find(
          (s) => s.id === (own(g) ? g.black : g.white),
        );
        return {
          code: g.code,
          opponent: other ? shortName(other) : "Шахматист",
          control: g.control,
          result:
            g.result === "1/2-1/2"
              ? "draw"
              : g.result === (own(g) ? "1-0" : "0-1")
                ? "win"
                : "loss",
          reason: g.reason,
          at: g.at,
          plies: g.plies,
          rated: g.rated,
          delta: own(g) ? g.delta : -g.delta,
        };
      }),
    });
  } catch (e) {
    console.error("History unavailable", e);
    return reply({ error: "История временно недоступна" }, 503);
  }
}
