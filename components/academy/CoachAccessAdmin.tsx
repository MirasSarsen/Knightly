"use client";
import { useEffect, useState } from "react";
type Data = {
  trainers: {
    id: string;
    name: string;
    enabled: boolean;
    studentIds: string[];
  }[];
  students: { id: string; name: string; group: string }[];
};
export default function CoachAccessAdmin() {
  const [message, setMessage] = useState("");
  const [data, setData] = useState<Data | null>(null),
    [id, setId] = useState(""),
    [ids, setIds] = useState<string[]>([]),
    [code, setCode] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    const r = await fetch("/api/coaches?role=admin", { cache: "no-store" });
    const d = await r.json();
    if (!r.ok) throw Error(d.error);
    setData(d as Data);
    return d as Data;
  }
  useEffect(() => {
    const timer = setTimeout(
      () => void load().catch((e) => setError(e.message)),
      0,
    );
    return () => clearTimeout(timer);
  }, []);
  const selected = data?.trainers.find((t) => t.id === id);
  async function run(action: string) {
    setBusy(true);
    setError("");
    setCode("");
    setMessage("");
    try {
      const r = await fetch("/api/coaches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, trainerId: id, studentIds: ids }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      if (d.code) setCode(d.code);
      if (action === "assign") setMessage("Список учеников сохранён.");
      if (action === "revoke") setMessage("Доступ тренера закрыт.");
      const refreshed = await load();
      setIds(refreshed.trainers.find((t) => t.id === id)?.studentIds ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel grid gap-4">
      <h1 className="text-2xl">Доступ тренеров</h1>
      <p>
        Выдайте личный код тренеру и выберите учеников. Финансы и управление
        академией остаются доступны только администратору.
      </p>
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!data ? (
        <p>Загрузка…</p>
      ) : (
        <>
          <label>
            Тренер
            <select
              className="field mt-2"
              disabled={busy}
              value={id}
              onChange={(e) => {
                const t = data.trainers.find((t) => t.id === e.target.value);
                setId(e.target.value);
                setIds(t?.studentIds ?? []);
                setCode("");
                setMessage("");
              }}
            >
              <option value="">Выберите тренера</option>
              {data.trainers.map((t) => (
                <option value={t.id} key={t.id}>
                  {t.name} · {t.enabled ? "Доступ выдан" : "Нет доступа"}
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <>
              <div className="flex flex-wrap gap-2">
                <button
                  className="action primary"
                  disabled={busy}
                  onClick={() => {
                    if (
                      !selected.enabled ||
                      confirm(
                        "Старый код и текущие сеансы перестанут работать. Продолжить?",
                      )
                    )
                      void run("issue");
                  }}
                >
                  {selected.enabled ? "Обновить код" : "Выдать код"}
                </button>
                {selected.enabled && (
                  <button
                    className="action danger"
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Отозвать доступ тренера?"))
                        void run("revoke");
                    }}
                  >
                    Отозвать доступ
                  </button>
                )}
              </div>
              {code && (
                <div className="notice break-all">
                  <p>
                    Передайте код лично тренеру. Он показывается только сейчас.
                  </p>
                  <code>{code}</code>
                  <button
                    className="action mt-2"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(code);
                        setMessage("Код скопирован.");
                      } catch {
                        setError("Скопируйте код вручную");
                      }
                    }}
                  >
                    Копировать код
                  </button>
                </div>
              )}
              {selected.enabled && (
                <>
                  <h2 className="text-xl">Закреплённые ученики</h2>
                  <div className="grid gap-2 max-h-96 overflow-auto">
                    {data.students.map((s) => (
                      <label
                        key={s.id}
                        className="flex gap-3 items-center p-3 border border-border rounded-lg"
                      >
                        <input
                          type="checkbox"
                          disabled={busy}
                          checked={ids.includes(s.id)}
                          onChange={(e) =>
                            setIds((old) =>
                              e.target.checked
                                ? [...old, s.id]
                                : old.filter((x) => x !== s.id),
                            )
                          }
                        />
                        {s.name} · {s.group}
                      </label>
                    ))}
                  </div>
                  <button
                    className="action primary"
                    disabled={busy}
                    onClick={() => void run("assign")}
                  >
                    Сохранить список учеников
                  </button>
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
