"use client";
import { useEffect, useState, useRef } from "react";
import { timeControls, type TimeControl } from "@/lib/time-control";
type State = {
  match: { id: string; control: TimeControl; canCancel: boolean } | null;
  waiting: boolean;
  secondsLeft: number;
  control: TimeControl | null;
};
async function call(body?: object) {
  const r = await fetch("/api/chess/matchmaking", {
    cache: "no-store",
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Подбор недоступен");
  return d as State;
}
export default function RatingLobby() {
  const ticket = useRef(0),
    changing = useRef(false);
  const [seconds, setSeconds] = useState(0);
  const [data, setData] = useState<State | null>(null),
    [control, setControl] = useState<TimeControl>("10+5"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    let alive = true,
      loading = false;
    async function refresh() {
      if (loading || changing.current || document.hidden) return;
      const id = ++ticket.current;
      loading = true;
      try {
        const d = await call();
        if (alive && id === ticket.current) {
          setData(d);
          setSeconds(d.secondsLeft);
          setError("");
        }
      } catch (e) {
        if (alive && id === ticket.current)
          setError(e instanceof Error ? e.message : "Ошибка");
      } finally {
        loading = false;
      }
    }
    const first = setTimeout(refresh, 0);
    const t = setInterval(refresh, data?.waiting ? 3000 : 20000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(t);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [data?.waiting]);
  useEffect(() => {
    if (!data?.waiting) return;
    const timer = setInterval(
      () => setSeconds((s) => Math.max(0, s - 1)),
      1000,
    );
    return () => clearInterval(timer);
  }, [data?.waiting]);
  async function act(action: string) {
    if (changing.current) return;
    changing.current = true;
    ticket.current++;
    setBusy(true);
    setError("");
    try {
      const d = await call({ action, control, id: data?.match?.id });
      setData(d);
      setSeconds(d.secondsLeft);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      changing.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="panel grid gap-3 mb-5">
      <h2 className="text-2xl">Рейтинговая игра</h2>
      <p>
        Автоматический поиск соперника. Начальный рейтинг — 1200. Товарищеские
        партии рейтинг не меняют.
      </p>
      {data?.match ? (
        <>
          <strong role="status">Соперник найден · {data.match.control}</strong>
          <a
            className="action primary academy-large-action"
            href={
              "/online-game/multiplayer?rated=" +
              encodeURIComponent(data.match.id)
            }
          >
            Открыть партию
          </a>
          {data.match.canCancel && (
            <button
              className="action"
              disabled={busy}
              onClick={() => void act("cancel")}
            >
              Отменить, если соперник не подключился
            </button>
          )}
        </>
      ) : data?.waiting ? (
        <>
          <p>
            Идёт поиск · {data.control}. Осталось {seconds} сек.
            <progress
              className="w-full accent-emerald-400"
              aria-label="Осталось времени на поиск"
              value={seconds}
              max={60}
            />
          </p>
          <button
            className="action"
            disabled={busy}
            onClick={() => void act("leave")}
          >
            Остановить поиск
          </button>
        </>
      ) : (
        <>
          <label>
            Контроль времени
            <select
              className="field"
              value={control}
              onChange={(e) => setControl(e.target.value as TimeControl)}
            >
              {timeControls.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <button
            className="action primary academy-large-action"
            disabled={busy || !data}
            onClick={() => void act("join")}
          >
            Найти соперника
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
