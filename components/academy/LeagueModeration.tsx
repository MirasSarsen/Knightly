"use client";
import { useEffect, useState, useCallback } from "react";
import type { Report } from "@/lib/league";
type Row = Report & {
  fromName: string;
  againstName: string;
  suspended: boolean;
};
export default function LeagueModeration() {
  const [rows, setRows] = useState<Row[] | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/league/moderation", { cache: "no-store" }),
        data = await r.json();
      if (!r.ok) throw Error(data.error);
      setRows(data.reports);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось загрузить жалобы");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  async function action(id: string, action: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/league/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      if (!r.ok) throw Error((await r.json()).error);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="league-stack">
      <h1 className="text-3xl font-bold">Жалобы на сообщения</h1>
      <p className="muted">
        Видны только сообщения, на которые поступила жалоба. Жалоба
        автоматически блокирует переписку между участниками.
      </p>
      <button className="action" onClick={() => void load()}>
        Обновить
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {rows === null ? (
        <p>Загрузка…</p>
      ) : rows.length === 0 ? (
        <p>Жалоб пока нет.</p>
      ) : (
        rows.map((r) => (
          <article key={r.id} className="panel league-stack">
            <h2>{r.reason}</h2>
            <p>От: {r.fromName}</p>
            <p>На: {r.againstName}</p>
            <p>Сообщение: «{r.evidence.phrase}»</p>
            <p className="muted">
              {new Date(r.at).toLocaleString("ru-RU")} ·{" "}
              {r.resolved ? "Рассмотрена" : "Новая жалоба"}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                className="action"
                disabled={busy || r.resolved}
                onClick={() => void action(r.id, "resolve")}
              >
                Отметить рассмотренной
              </button>
              <button
                className="action danger"
                disabled={busy || r.suspended}
                onClick={() => {
                  if (
                    confirm(
                      "Запретить отправку сообщений для " + r.againstName + "?",
                    )
                  )
                    void action(r.id, "suspend");
                }}
              >
                Запретить сообщения
              </button>
              <button
                className="action"
                disabled={busy || !r.suspended}
                onClick={() => void action(r.id, "restore")}
              >
                Восстановить право общения
              </button>
            </div>
          </article>
        ))
      )}
    </section>
  );
}
