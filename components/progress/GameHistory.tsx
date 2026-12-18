"use client";
import { useEffect, useState } from "react";
import ChessBoard from "@/components/chess/ChessBoard";
import { fromFEN } from "@/lib/chess";
import type { Category } from "@/lib/game-history";
type Game = {
  code: string;
  opponent: string;
  control: string;
  result: "win" | "draw" | "loss";
  reason: string;
  at: number;
  plies: number;
  rated: boolean;
  delta: number;
};
type Data = {
  ratings: { category: Category; value: number; history: number[] }[];
  total: number;
  wins: number;
  draws: number;
  games: Game[];
};
type Replay = { fens: string[]; moves: string[]; color: "w" | "b" };
const labels = { blitz: "Блиц", rapid: "Рапид", classical: "Классика" },
  results = { win: "Победа", draw: "Ничья", loss: "Поражение" };
async function get(path = "") {
  const r = await fetch("/api/chess/history" + path, { cache: "no-store" });
  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Ошибка");
  return d;
}
export default function GameHistory() {
  const [filter, setFilter] = useState("all"),
    [query, setQuery] = useState("");
  const [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(""),
    [replay, setReplay] = useState<Replay | null>(null),
    [cursor, setCursor] = useState(0),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void get()
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  async function open(code: string) {
    setBusy(true);
    setError("");
    try {
      setReplay(await get("?code=" + encodeURIComponent(code)));
      setCursor(0);
      requestAnimationFrame(() =>
        document.getElementById("replay-title")?.focus(),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  }
  const games =
    data?.games.filter(
      (g) =>
        (filter === "all" ||
          filter === g.result ||
          (filter === "rated" && g.rated)) &&
        g.opponent.toLowerCase().includes(query.trim().toLowerCase()),
    ) ?? [];
  return (
    <section className="panel grid gap-4">
      <h2 className="text-2xl">История партий и рейтинг</h2>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!data ? (
        <p className="muted">{error ? "История недоступна" : "Загрузка…"}</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {data.ratings.map((r) => (
              <div className="panel" key={r.category}>
                <p>{labels[r.category]}</p>
                <strong className="text-3xl">{r.value}</strong>
                <p className="muted text-sm">
                  {r.history.length
                    ? "Изменения: " + r.history.slice(-6).join(" → ")
                    : "Пока нет рейтинговых партий"}
                </p>
              </div>
            ))}
          </div>
          <p>
            Партий: {data.total} · Побед: {data.wins} · Ничьих: {data.draws} ·
            Поражений: {data.total - data.wins - data.draws}
          </p>
          <a className="action primary w-fit" href="/online-game/multiplayer">
            Играть по сети
          </a>
          {replay && (
            <div className="grid gap-3">
              <h3
                tabIndex={-1}
                id="replay-title"
                className="text-xl scroll-mt-28"
              >
                Просмотр партии
              </h3>
              <input
                className="w-full accent-emerald-400"
                aria-label="Позиция в партии"
                type="range"
                min={0}
                max={replay.moves.length}
                value={cursor}
                onChange={(e) => setCursor(Number(e.target.value))}
              />
              <div className="board-wrap max-w-lg">
                <ChessBoard
                  position={fromFEN(replay.fens[cursor])}
                  previous={cursor ? fromFEN(replay.fens[cursor - 1]) : null}
                  flipped={replay.color === "b"}
                  selected={null}
                  available={[]}
                  enabled={false}
                  onSelect={() => {}}
                  onTap={() => {}}
                  onDrop={() => {}}
                />
              </div>
              <p>
                {cursor ? replay.moves[cursor - 1] : "Начальная позиция"} ·{" "}
                {cursor}/{replay.moves.length}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  className="action"
                  disabled={!cursor}
                  onClick={() => setCursor((x) => x - 1)}
                >
                  ← Ход назад
                </button>
                <button
                  className="action"
                  disabled={cursor >= replay.moves.length}
                  onClick={() => setCursor((x) => x + 1)}
                >
                  Ход вперёд →
                </button>
                <button className="action" onClick={() => setReplay(null)}>
                  Закрыть
                </button>
              </div>
            </div>
          )}
          {data.games.length > 0 && (
            <div className="grid sm:grid-cols-2 gap-3">
              <label>
                Соперник
                <input
                  className="field"
                  type="search"
                  placeholder="Найти по имени"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <label>
                Показать
                <select
                  className="field"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">Все партии</option>
                  <option value="rated">Рейтинговые</option>
                  <option value="win">Победы</option>
                  <option value="loss">Поражения</option>
                  <option value="draw">Ничьи</option>
                </select>
              </label>
              <p aria-live="polite">
                Найдено {games.length} из последних {data.games.length}
              </p>
            </div>
          )}
          {games.length ? (
            games.map((g) => (
              <article key={g.code} className="panel grid gap-2">
                <strong>
                  {g.opponent} · {g.control}
                </strong>
                <p>
                  {results[g.result]} ·{" "}
                  {g.rated
                    ? `Рейтинг ${g.delta >= 0 ? "+" : ""}${g.delta}`
                    : "Без рейтинга"}{" "}
                  · {new Date(g.at).toLocaleDateString("ru-RU")}
                </p>
                <button
                  className="action w-fit"
                  disabled={busy}
                  onClick={() => void open(g.code)}
                >
                  Посмотреть партию
                </button>
              </article>
            ))
          ) : data.games.length ? (
            <button
              className="action"
              onClick={() => {
                setFilter("all");
                setQuery("");
              }}
            >
              Нет совпадений · Сбросить фильтры
            </button>
          ) : (
            <p className="muted">
              Сыграйте партию с аккаунтом из лиги или в рейтинговом подборе.
              Здесь будут сохраняться завершённые партии.
            </p>
          )}
        </>
      )}
    </section>
  );
}
