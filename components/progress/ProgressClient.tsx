"use client";
import { useCallback, useEffect, useState, useRef } from "react";
import Link from "next/link";
import ProfilePhoto from "./ProfilePhoto";
import { skills, passportSummary } from "@/lib/progress";
import type { Student } from "@/lib/academy";
import ManualSubscription, {
  type Subscription,
} from "@/components/payments/ManualSubscription";
import GameHistory from "./GameHistory";
import type { studentCompetitionStats } from "@/lib/competition";
type Summary = ReturnType<typeof passportSummary> & {
  competitionStats?: ReturnType<typeof studentCompetitionStats>;
};
type Data = {
  checkout?: { pendingVerification: boolean };
  subscription?: Subscription;
  admin: boolean;
  student?: Student | null;
  students?: Student[];
  passports?: ({ studentId: string } & Summary)[];
} & Partial<Summary>;
export async function progressAction(body: object) {
  const r = await fetch("/api/academy-progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Ошибка сервера");
  return d;
}
export function PassportView({ summary }: { summary: Summary }) {
  const points = summary.ratings
    .map((r, i) => {
      const a = (i * Math.PI) / 3;
      return `${160 + ((90 * (r.score ?? 0)) / 100) * Math.sin(a)},${120 - ((90 * (r.score ?? 0)) / 100) * Math.cos(a)}`;
    })
    .join(" ");
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {summary.competitionStats && (
        <section className="panel lg:col-span-2">
          <h2 className="text-xl mb-3">Турнирный путь</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ["Партий", summary.competitionStats.played],
              ["Побед", summary.competitionStats.wins],
              ["Ничьих", summary.competitionStats.draws],
              ["Турниров / дуэлей", summary.competitionStats.events],
            ].map(([label, value]) => (
              <div key={label} className="border border-border rounded-xl p-3">
                <p className="muted text-sm">{label}</p>
                <strong className="text-3xl">{value}</strong>
              </div>
            ))}
          </div>
          <p className="muted mt-3 text-sm">
            Только подтверждённые партии лиги академии.
          </p>
        </section>
      )}
      <section className="panel">
        <h2 className="text-xl">Карта навыков</h2>
        <p className="muted">Оценки тренера, не автоматический рейтинг.</p>
        <svg
          role="img"
          aria-label="Диаграмма навыков"
          viewBox="0 0 320 240"
          className="w-full max-w-sm mx-auto"
        >
          {[0.25, 0.5, 0.75, 1].map((r) => (
            <polygon
              key={r}
              points={skills
                .map(
                  (_, i) =>
                    `${160 + 90 * r * Math.sin((i * Math.PI) / 3)},${120 - 90 * r * Math.cos((i * Math.PI) / 3)}`,
                )
                .join(" ")}
              fill="none"
              stroke="#53666e"
            />
          ))}
          {skills.map((_, i) => (
            <line
              key={i}
              x1="160"
              y1="120"
              x2={160 + 90 * Math.sin((i * Math.PI) / 3)}
              y2={120 - 90 * Math.cos((i * Math.PI) / 3)}
              stroke="#53666e"
            />
          ))}
          <polygon
            points={points}
            fill="#10b981"
            fillOpacity=".25"
            stroke="#10b981"
            strokeWidth="2"
          />
          {summary.ratings.map((r, i) => (
            <text
              key={r.name}
              x={160 + 105 * Math.sin((i * Math.PI) / 3)}
              y={124 - 105 * Math.cos((i * Math.PI) / 3)}
              textAnchor="middle"
              fill="currentColor"
              fontSize="10"
            >
              {i + 1}
            </text>
          ))}
        </svg>
        <div className="grid gap-2">
          {summary.ratings.map((r, i) => (
            <div key={r.name}>
              <div className="flex justify-between gap-2">
                <span>
                  {i + 1}. {r.name}
                </span>
                <strong>
                  {r.score === null ? "Нет оценки" : `${r.score}/100`}
                </strong>
              </div>
              <progress
                className="w-full accent-emerald-500"
                max={100}
                value={r.score ?? 0}
              />
            </div>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2 className="text-xl mb-3">Коллекция знаков академии</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {summary.badges.map((b, i) => (
            <article
              key={b.name}
              className={`rounded-xl border p-4 ${b.earned ? "border-primary bg-emerald-950/30" : "border-border opacity-65"}`}
            >
              <div className="text-3xl" aria-hidden="true">
                {["♙", "♔", "♞", "♜", "✦"][i]}
              </div>
              <h3>{b.name}</h3>
              <p className="muted text-sm">{b.description}</p>
              <p className="mt-2 text-sm">
                {b.earned ? "Получен" : "Ещё не получен"}
              </p>
            </article>
          ))}
        </div>
      </section>
      <section className="panel lg:col-span-2">
        <h2 className="text-xl">Дневник тренера</h2>
        {summary.history.length === 0 ? (
          <p className="muted">Оценок пока нет.</p>
        ) : (
          summary.history.map((a, i) => (
            <div className="list-line flex-wrap" key={`${a.at}-${i}`}>
              <div>
                <strong>
                  {skills[a.skill]} · {a.score}/100
                </strong>
                <p className="muted break-words">
                  {a.note || "Без комментария"}
                </p>
              </div>
              <span>{new Date(a.at).toLocaleDateString("ru-RU")}</span>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
export default function ProgressClient({
  coach = false,
  initialStudentId = "",
  photoEnabled = false,
}: {
  coach?: boolean;
  initialStudentId?: string;
  photoEnabled?: boolean;
}) {
  const [graded, setGraded] = useState(false);
  const [search, setSearch] = useState(""),
    [copied, setCopied] = useState("");
  const [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [code, setCode] = useState(""),
    [issued, setIssued] = useState(""),
    [studentId, setStudentId] = useState(initialStudentId),
    [skill, setSkill] = useState(0),
    [score, setScore] = useState(50),
    [note, setNote] = useState("");
  const revision = useRef(0);
  const load = useCallback(async () => {
    const ticket = ++revision.current;
    const r = await fetch(
      `/api/academy-progress?role=${coach ? "coach" : "student"}`,
      { cache: "no-store" },
    );
    const d = await r.json();
    if (ticket !== revision.current) return;
    if (!r.ok) throw Error(d.error);
    setData(d);
  }, [coach]);
  useEffect(() => {
    const timer = setTimeout(
      () => void load().catch((e) => setError(e.message)),
      0,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [load]);
  useEffect(() => {
    if (coach) return;
    const refresh = () => {
      void load().catch(() => {});
    };
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [coach, load]);
  const loaded = !!data,
    passportStudentId = data?.student?.id,
    checkout = !!data?.checkout;
  useEffect(() => {
    if (!coach && loaded)
      window.dispatchEvent(new Event("academy:session-changed"));
  }, [coach, loaded, passportStudentId, checkout]);
  useEffect(() => {
    if (
      (passportStudentId || checkout) &&
      window.location.hash === "#subscription"
    )
      document
        .getElementById("subscription")
        ?.scrollIntoView({ block: "start" });
  }, [passportStudentId, checkout]);
  async function run(body: { action: string; [key: string]: unknown }) {
    setBusy(true);
    setError("");
    try {
      setGraded(false);
      const result = await progressAction(body);
      if (body.action === "assess") {
        setGraded(true);
        setNote("");
      }
      if (body.action === "login" || body.action === "logout")
        window.dispatchEvent(new Event("academy:session-changed"));
      if (result.code) {
        setIssued(result.code);
        setCopied("");
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  }
  const chosen = data?.passports?.find((p) => p.studentId === studentId);
  return (
    <div className="shell section-space grid gap-5">
      <div className="page-heading">
        <span className="eyebrow">Шахматная Академия / Обучение</span>
        <h1>
          {coach
            ? "Паспорт и код ученика"
            : data?.checkout
              ? "Оплата доступа"
              : data?.student
                ? "Мой шахматный паспорт"
                : "Вход ученика"}
        </h1>
        <p>
          {coach
            ? "Выберите ученика. Если он уже входит по своему коду, менять его не нужно."
            : "Личный путь обучения и достижения, подтверждённые тренером."}
        </p>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!data ? (
        <p className="muted">{error ? "Данные недоступны" : "Загрузка…"}</p>
      ) : coach ? (
        data.admin ? (
          <>
            <section className="panel grid gap-4">
              {!studentId ? (
                <>
                  <label>
                    Найти ученика
                    <input
                      className="field"
                      type="search"
                      placeholder="Имя или группа"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </label>
                  {!data.students?.some((s) =>
                    (s.name + " " + s.group)
                      .toLowerCase()
                      .includes(search.trim().toLowerCase()),
                  ) && (
                    <p>
                      Ученик не найден. Проверьте имя или откройте список
                      заявок.
                    </p>
                  )}
                  {data.students
                    ?.filter((s) =>
                      (s.name + " " + s.group)
                        .toLowerCase()
                        .includes(search.trim().toLowerCase()),
                    )
                    .map((s) => (
                      <button
                        key={s.id}
                        className="action desk-student"
                        onClick={() => {
                          setGraded(false);
                          setStudentId(s.id);
                          setIssued("");
                          setError("");
                          setSkill(0);
                          setScore(50);
                          setNote("");
                        }}
                      >
                        <span>
                          {s.name} · {s.group}
                        </span>
                        <span>Выбрать →</span>
                      </button>
                    ))}
                </>
              ) : (
                <>
                  <div className="desk-actions">
                    <h2>
                      {data.students?.find((s) => s.id === studentId)?.name ||
                        "Ученик не найден"}
                    </h2>
                    <button
                      className="action"
                      disabled={busy}
                      onClick={() => {
                        setStudentId("");
                        setIssued("");
                        setSearch("");
                        setError("");
                      }}
                    >
                      Выбрать другого
                    </button>
                  </div>
                  {issued ? (
                    <div className="notice grid gap-3">
                      <strong>Личный код готов</strong>
                      <code className="break-all select-all">{issued}</code>
                      <button
                        className="action primary"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(issued);
                            setCopied("Код скопирован.");
                          } catch {
                            setCopied("Выделите код и скопируйте его вручную.");
                          }
                        }}
                      >
                        Скопировать код
                      </button>
                      <span role="status">{copied}</span>
                      <p>
                        Передайте код только ученику или родителю. После ухода
                        со страницы посмотреть его снова не получится.
                      </p>
                    </div>
                  ) : (
                    data.students?.some((s) => s.id === studentId) && (
                      <>
                        <p>
                          {chosen
                            ? "У ученика есть паспорт. Замените код, только если старый потерян."
                            : "Создайте паспорт, чтобы получить личный код для входа."}
                        </p>
                        <button
                          className="action primary"
                          disabled={busy}
                          onClick={() => {
                            if (
                              !chosen ||
                              window.confirm(
                                "Заменить код для " +
                                  data.students?.find((s) => s.id === studentId)
                                    ?.name +
                                  "? Старый код перестанет работать.",
                              )
                            )
                              void run({ action: "issue", studentId });
                          }}
                        >
                          {chosen
                            ? "Заменить потерянный код"
                            : "Создать паспорт и код"}
                        </button>
                      </>
                    )
                  )}
                </>
              )}
              {chosen && (
                <details key={studentId}>
                  <summary>Поставить оценку</summary>
                  <form
                    className="grid gap-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void run({
                        action: "assess",
                        studentId,
                        skill,
                        score,
                        note,
                      });
                    }}
                  >
                    <label>
                      Навык
                      <select
                        className="field mt-2"
                        value={skill}
                        onChange={(e) => {
                          setGraded(false);
                          setSkill(Number(e.target.value));
                        }}
                      >
                        {skills.map((s, i) => (
                          <option key={s} value={i}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Оценка (0–100)
                      <input
                        className="field mt-2"
                        type="number"
                        min={0}
                        max={100}
                        required
                        value={score}
                        onChange={(e) => {
                          setGraded(false);
                          setScore(Number(e.target.value));
                        }}
                      />
                    </label>
                    <label>
                      Комментарий
                      <textarea
                        className="field mt-2"
                        maxLength={500}
                        value={note}
                        onChange={(e) => {
                          setGraded(false);
                          setNote(e.target.value);
                        }}
                      />
                    </label>
                    <button className="action primary" disabled={busy}>
                      Сохранить оценку
                    </button>
                    {graded && (
                      <p role="status" className="notice">
                        Оценка сохранена.
                      </p>
                    )}
                  </form>
                </details>
              )}
            </section>
            {chosen && (
              <details className="panel">
                <summary>Посмотреть результаты ученика</summary>
                <PassportView summary={chosen} />
              </details>
            )}
          </>
        ) : (
          <p>Войдите как тренер.</p>
        )
      ) : data.admin ? (
        <p className="notice">
          Вы вошли как тренер. Для просмотра паспорта ученика используйте
          отдельное окно инкогнито.
        </p>
      ) : data.checkout && data.subscription ? (
        <>
          <section className="panel grid gap-3">
            <h2 className="text-2xl">
              {data.checkout.pendingVerification
                ? "Профиль на проверке"
                : "Требуется подтверждённая оплата"}
            </h2>
            <p>
              Личный код проверен. Вход в академию откроется после подтверждения
              профиля и оплаты администратором. Пока доступны только оплата и
              проверка её статуса.
            </p>
            <p className="muted">
              Статус проверяется автоматически каждые 15 секунд. После активации
              откроется ваш паспорт и все платные возможности.
            </p>
            <button
              className="action w-fit"
              disabled={busy}
              onClick={() => void run({ action: "logout" })}
            >
              Отменить вход / сменить аккаунт
            </button>
          </section>
          <ManualSubscription
            subscription={data.subscription}
            onRefresh={load}
          />
        </>
      ) : data.student && data.ratings && data.badges && data.history ? (
        <>
          <section className="panel">
            {photoEnabled && <ProfilePhoto key={data.student.id} />}
            <h2 className="text-2xl">{data.student.name}</h2>
            <p>
              {data.student.group} · Рейтинг:{" "}
              {data.student.rating || "не установлен"}
            </p>
            {data.student.rank && (
              <p className="muted mt-1">
                Разряд (по заявке): {data.student.rank}
              </p>
            )}
            {data.student.pendingVerification && (
              <p className="notice mt-3">
                Профиль ожидает проверки академией. До подтверждения он не
                отображается в лиге.
              </p>
            )}
            <button
              className="action mt-3"
              disabled={busy}
              onClick={() => void run({ action: "logout" })}
            >
              Выйти
            </button>
          </section>
          <Link href="/league" className="action w-fit">
            Лига академии →
          </Link>
          {data.subscription && (
            <ManualSubscription
              subscription={data.subscription}
              onRefresh={load}
            />
          )}{" "}
          <Link
            className="action primary"
            href="/arena?mine=1"
            prefetch={false}
          >
            Мои турниры и сертификаты
          </Link>
          <GameHistory key={data.student.id} />
          <PassportView
            summary={{
              ratings: data.ratings,
              badges: data.badges,
              history: data.history,
              competitionStats: data.competitionStats,
            }}
          />
        </>
      ) : (
        <form
          className="panel grid gap-3 max-w-lg"
          onSubmit={(e) => {
            e.preventDefault();
            void run({ action: "login", code: code.trim().toLowerCase() });
          }}
        >
          <label>
            Личный код паспорта
            <input
              autoComplete="off"
              className="field mt-2"
              type="password"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={64}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
          </label>
          <button className="action primary" disabled={busy}>
            Войти
          </button>
          <p className="muted">
            Введите код, полученный при регистрации или от администратора. Для
            входа нужна действующая подписка. Если она не оплачена или истекла,
            откроется только оплата. Если код потерян, обратитесь в академию для
            восстановления после проверки личности. Не передавайте его
            посторонним.
          </p>
          <Link href="/register" className="action">
            Нет кода? Подать заявку
          </Link>
          <Link href="/login" className="muted">
            ← Все варианты входа
          </Link>
        </form>
      )}
    </div>
  );
}
