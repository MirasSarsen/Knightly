"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  UsersRound,
  Wallet,
  Inbox,
  KeyRound,
  CalendarDays,
  GraduationCap,
  BookOpen,
  Trophy,
  Flag,
  ChevronRight,
  UserRoundCog,
  Medal,
  Gamepad2,
  type LucideIcon,
} from "lucide-react";
import { days, titles, type Academy, type Collection } from "@/lib/academy";
import { ageAt } from "@/lib/birth-date";
type Tab = "overview" | Collection | "applications";
type Field = { key: string; label: string; type?: string; options?: string[] };
const fields: Record<Collection, Field[]> = {
  students: [
    { key: "name", label: "Фамилия, имя и отчество" },
    { key: "group", label: "Группа" },
    { key: "rating", label: "Рейтинг", type: "number" },
    { key: "desc", label: "Описание (необязательно)", type: "textarea" },
  ],
  trainers: [
    { key: "name", label: "Фамилия, имя и отчество" },
    { key: "specialty", label: "Специализация" },
    { key: "desc", label: "Описание (необязательно)", type: "textarea" },
  ],
  schedule: [
    { key: "day", label: "День недели", options: days },
    { key: "time", label: "Время", type: "time" },
    { key: "label", label: "Группа / занятие" },
  ],
  tournaments: [
    { key: "name", label: "Название" },
    { key: "date", label: "Дата", type: "date" },
    { key: "level", label: "Уровень" },
    { key: "location", label: "Место" },
    { key: "format", label: "Формат (необязательно)" },
  ],
  tasks: [
    { key: "title", label: "Название" },
    { key: "group", label: "Группа" },
    { key: "due", label: "Срок", type: "date" },
    { key: "description", label: "Описание (необязательно)", type: "textarea" },
    { key: "done", label: "Закрыть старую запись", type: "checkbox" },
  ],
};
const empty = (c: Collection) =>
  Object.fromEntries(
    fields[c].map((f) => [
      f.key,
      f.key === "group" && c === "students"
        ? "Не указана"
        : (f.options?.[0] ??
          (f.type === "checkbox" ? false : f.type === "number" ? 0 : "")),
    ]),
  );
const names = {
  ...titles,
  tasks: "Старые текстовые задания",
  tournaments: "Календарь турниров",
  applications: "Заявки на обучение",
  overview: "Что нужно сделать?",
};
const add = {
  students: "Добавить ученика",
  trainers: "Добавить тренера",
  schedule: "Добавить занятие",
  tasks: "Добавить текстовую запись",
  tournaments: "Добавить турнир",
};
const statuses = { new: "Новая", accepted: "Принята", declined: "Отклонена" };
const date = (s: string) => s.slice(0, 10).split("-").reverse().join(".");
const section = (t: string) => "/dashboard?section=" + t;
const passport = (id: string) =>
  "/dashboard/progress?student=" + encodeURIComponent(id);
function Tile({
  icon: Icon,
  title,
  hint,
  href,
  count,
}: {
  icon: LucideIcon;
  title: string;
  hint: string;
  href: string;
  count?: number | null;
}) {
  return (
    <Link href={href} prefetch={false} className="desk-tile">
      <span className="desk-symbol">
        <Icon size={30} aria-hidden="true" />
      </span>
      <span>
        <strong>{title}</strong>
        <small>{hint}</small>
        {!!count && <b>На проверке — {count}</b>}
      </span>
      <ChevronRight aria-hidden="true" />
    </Link>
  );
}
export default function Dashboard({
  initial,
  initialTab: tab = "overview",
  reviews,
}: {
  initial: Academy;
  initialTab?: Tab;
  reviews?: number | null;
}) {
  const [db, setDb] = useState(initial),
    [query, setQuery] = useState(""),
    [editing, setEditing] = useState<string | null>(null),
    [draft, setDraft] = useState<Record<string, unknown>>({}),
    [accepted, setAccepted] = useState<Academy["applications"][number]>(),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [birth, setBirth] = useState(""),
    [consent, setConsent] = useState(false),
    [filter, setFilter] = useState("all"),
    [limit, setLimit] = useState(20);
  const active = tab !== "overview" && tab !== "applications" ? tab : null;
  const home = tab === "overview",
    pending = db.applications.filter((a) => a.status === "new").length;
  const verifiedAge = ageAt(birth, new Date().getTime()),
    teen = verifiedAge !== null && verifiedAge >= 13 && verifiedAge < 18;
  const anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (editing || error || notice)
      anchor.current?.scrollIntoView({ block: "start" });
  }, [editing, error, notice]);
  function reset() {
    setEditing(null);
    setNotice("");
    setAccepted(undefined);
    setError("");
  }
  async function signout() {
    setBusy(true);
    try {
      const r = await fetch("/api/session", { method: "DELETE" });
      if (!r.ok) throw Error();
      location.replace("/dashboard");
    } catch {
      setError("Не удалось выйти. Проверьте подключение и попробуйте снова.");
      setBusy(false);
    }
  }
  async function save(
    action: string,
    id?: string,
    data?: Record<string, unknown>,
  ) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    setAccepted(undefined);
    let saved = false;
    try {
      const r = await fetch("/api/academy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collection: tab, action, id, data }),
      });
      if (!r.ok) throw Error((await r.json()).error);
      saved = true;
      setEditing(null);
      const result = await fetch("/api/academy", { cache: "no-store" });
      if (!result.ok) throw Error();
      const fresh: Academy = await result.json();
      setDb(fresh);
      if (action === "enroll")
        setAccepted(fresh.applications.find((a) => a.id === id));
      if (action === "create" || action === "update") {
        setQuery("");
        setLimit(20);
      }
      setNotice(
        action === "enroll"
          ? "Заявка принята. Если у ученика ещё нет кода, выдайте его в паспорте."
          : action === "delete"
            ? "Запись удалена."
            : action === "verify-birth-date"
              ? "Дата рождения сохранена."
              : action === "status"
                ? "Статус заявки изменён."
                : "Готово. Данные сохранены.",
      );
    } catch (e) {
      setError(
        saved
          ? "Изменения сохранены. Обновите страницу, чтобы увидеть их."
          : e instanceof Error && !(e instanceof TypeError)
            ? e.message
            : "Проверьте подключение. Перед повтором обновите список.",
      );
    } finally {
      setBusy(false);
    }
  }
  const q = query.trim().toLowerCase();
  function contains(...values: unknown[]) {
    return values.join(" ").toLowerCase().includes(q);
  }
  const applications = db.applications
    .filter(
      (a) =>
        (filter === "all" || filter === a.status) &&
        contains(a.fullName, a.contact, a.trainerName),
    )
    .sort(
      (a, b) =>
        Number(b.status === "new") - Number(a.status === "new") ||
        b.createdAt.localeCompare(a.createdAt),
    );
  const rows = active
    ? db[active].filter((r) => contains(...Object.values(r)))
    : [];
  const count = active ? rows.length : applications.length;
  const birthId = editing?.startsWith("birth:") ? editing.slice(6) : null;
  const student = db.students.find((s) => s.id === birthId);
  return (
    <main className="shell desk-main">
      <header className="desk-bar">
        {home ? (
          <strong>Шахматная академия</strong>
        ) : (
          <Link href="/dashboard" className="action" prefetch={false}>
            ← Главное меню
          </Link>
        )}
        {home && (
          <div className="desk-actions">
            <Link href="/" className="action">
              Открыть сайт
            </Link>
            <button className="action" disabled={busy} onClick={signout}>
              Выйти
            </button>
          </div>
        )}
      </header>
      <div ref={anchor} className="desk-anchor">
        <h1>
          {editing
            ? student
              ? "Дата рождения"
              : editing === "new" && active
                ? add[active]
                : "Изменить данные"
            : names[tab]}
        </h1>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {accepted?.studentId && (
          <Link
            prefetch={false}
            className="action primary w-fit"
            href={passport(accepted.studentId)}
          >
            Паспорт ученика · {accepted.fullName}
          </Link>
        )}
        {busy && <p role="status">Подождите…</p>}
      </div>
      {home ? (
        <>
          <div className="desk-grid">
            <Tile
              icon={Inbox}
              href={section("applications")}
              title="Проверить заявки"
              hint={
                pending
                  ? "Принять или отклонить заявку"
                  : "Новых заявок нет. Открыть список"
              }
              count={pending}
            />
            <Tile
              icon={Wallet}
              href="/dashboard/payments"
              title="Проверить оплату"
              hint={
                reviews === 0
                  ? "Все платежи проверены. Открыть историю"
                  : "Сверить платёж с Kaspi Pay"
              }
              count={reviews}
            />
            <Tile
              icon={UsersRound}
              href="/dashboard/students"
              title="Найти ученика"
              hint="Добавить ученика или изменить данные"
            />
            <Tile
              icon={KeyRound}
              href="/dashboard/progress"
              title="Выдать код ученику"
              hint="Открыть паспорт или заменить код"
            />
          </div>
          <details className="panel">
            <summary>Как оформить нового ученика?</summary>
            <ol className="desk-help">
              <li>
                Откройте «Проверить заявки», найдите имя и примите заявку.
              </li>
              <li>
                Если у ученика ещё нет кода, откройте его паспорт и создайте
                код. Передайте его лично семье.
              </li>
              <li>
                Когда придёт оплата, сверьте сумму и номер операции в Kaspi Pay.
                Затем подтвердите платёж в разделе «Проверить оплату».
              </li>
            </ol>
          </details>
          <h2>Занятия и сотрудники</h2>
          <div className="desk-grid secondary">
            <Tile
              icon={CalendarDays}
              href={section("schedule")}
              title="Расписание"
              hint="Дни и время занятий"
            />
            <Tile
              icon={GraduationCap}
              href={section("trainers")}
              title="Тренеры"
              hint="Добавить или изменить анкету"
            />
            <Tile
              icon={UserRoundCog}
              href="/dashboard/coaches"
              title="Доступ тренеров"
              hint="Выдать код и назначить учеников"
            />
            <Tile
              icon={BookOpen}
              href={section("tasks")}
              title="Задания"
              hint="Назначить задачу на доске и посмотреть результаты"
            />
            <Tile
              icon={Trophy}
              href={section("tournaments")}
              title="Календарь турниров"
              hint="Добавить дату и место"
            />
            <Tile
              icon={Medal}
              href="/dashboard/competitions"
              title="Соревнования"
              hint="Внести результаты вручную"
            />
            <Tile
              icon={Flag}
              href="/dashboard/moderation"
              title="Жалобы"
              hint="Проверить сообщения"
            />
            <Tile
              icon={Trophy}
              href="/arena"
              title="Онлайн-турниры"
              hint="Посмотреть игры и результаты"
            />
            <Tile
              icon={Gamepad2}
              href="/online-game"
              title="Шахматная доска"
              hint="Играть и разбирать партии"
            />
          </div>
        </>
      ) : editing && active ? (
        <form
          className="panel grid gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (birthId)
              void save("verify-birth-date", birthId, {
                birthDate: birth,
                teenChatAllowed: teen && consent,
              });
            else
              void save(
                editing === "new" ? "create" : "update",
                editing === "new" ? undefined : editing,
                draft,
              );
          }}
        >
          {student ? (
            <>
              <h2>{student.name}</h2>
              <label>
                Дата рождения
                <input
                  className="field"
                  type="date"
                  required
                  value={birth}
                  onChange={(e) => {
                    setBirth(e.target.value);
                    setConsent(false);
                  }}
                />
              </label>
              <p>
                Сверьте дату с родителем или документом. Другие ученики её не
                увидят.
              </p>
              {teen && (
                <label>
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />{" "}
                  Родитель разрешил свободную переписку
                </label>
              )}
              {birth && verifiedAge === null && (
                <p className="error">
                  Проверьте дату. Возраст должен быть от 3 до 120 лет.
                </p>
              )}
            </>
          ) : (
            <div className="edit-fields">
              {fields[active].map((f) => (
                <label key={f.key} className="dash-field-label">
                  {f.label}
                  {f.type === "checkbox" ? (
                    <input
                      className="ml-3"
                      type="checkbox"
                      checked={Boolean(draft[f.key])}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, [f.key]: e.target.checked }))
                      }
                    />
                  ) : f.options ? (
                    <select
                      className="field mt-2"
                      value={String(draft[f.key] ?? "")}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, [f.key]: e.target.value }))
                      }
                    >
                      {f.options.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : f.type === "textarea" ? (
                    <textarea
                      className="field mt-2"
                      maxLength={f.key === "description" ? 2000 : 1000}
                      rows={3}
                      value={String(draft[f.key] ?? "")}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, [f.key]: e.target.value }))
                      }
                    />
                  ) : (
                    <input
                      className="field mt-2"
                      type={f.type || "text"}
                      min={f.type === "number" ? 0 : undefined}
                      max={f.type === "number" ? 3500 : undefined}
                      maxLength={f.key === "format" ? 100 : 250}
                      required={f.key !== "format"}
                      value={String(draft[f.key] ?? "")}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, [f.key]: e.target.value }))
                      }
                    />
                  )}
                </label>
              ))}
            </div>
          )}
          <div className="desk-actions">
            <button
              className="action primary"
              disabled={busy || (!!birthId && verifiedAge === null)}
            >
              Сохранить
            </button>
            <button
              type="button"
              disabled={busy}
              className="action"
              onClick={reset}
            >
              Отмена
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="desk-tools">
            <label>
              {active ? "Поиск по списку" : "Имя или телефон"}
              <input
                className="field"
                type="search"
                placeholder={
                  tab === "students"
                    ? "Введите имя или группу"
                    : "Начните вводить…"
                }
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setLimit(20);
                }}
              />
            </label>
            {active ? (
              <button
                className="action primary"
                disabled={busy}
                onClick={() => {
                  reset();
                  setDraft(empty(active));
                  setEditing("new");
                }}
              >
                ＋ {add[active]}
              </button>
            ) : (
              <label>
                Какие заявки показать
                <select
                  className="field"
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setLimit(20);
                  }}
                >
                  <option value="all">Все заявки</option>
                  <option value="new">Только новые</option>
                  <option value="accepted">Принятые</option>
                  <option value="declined">Отклонённые</option>
                </select>
              </label>
            )}
          </div>
          <p className="muted" aria-live="polite">
            {count
              ? "Найдено записей — " + count
              : query || filter !== "all"
                ? "Ничего не найдено. Попробуйте изменить поиск."
                : "Список пока пуст."}
          </p>
          {!count && (query || filter !== "all") && (
            <button
              className="action"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Показать все
            </button>
          )}
          {active
            ? rows.slice(0, limit).map((row) => {
                const r = row as unknown as Record<string, unknown>,
                  title = String(r.name || r.title || r.label);
                return (
                  <article className="panel desk-record" key={row.id}>
                    <div>
                      <h2>{title}</h2>
                      {fields[active]
                        .filter(
                          (f) =>
                            !["name", "title", "label"].includes(f.key) &&
                            r[f.key] !== "",
                        )
                        .map((f) => (
                          <p key={f.key}>
                            {f.label.replace(" (необязательно)", "")} —{" "}
                            {f.type === "checkbox"
                              ? r[f.key]
                                ? "Да"
                                : "Нет"
                              : f.type === "date"
                                ? date(String(r[f.key]))
                                : String(r[f.key] ?? "—")}
                          </p>
                        ))}
                      {active === "students" &&
                        db.verifiedBirthDates?.[row.id] && (
                          <p>
                            Дата рождения —{" "}
                            {date(db.verifiedBirthDates[row.id].date)}
                          </p>
                        )}
                      {!!r.pendingVerification && (
                        <Link
                          className="action mt-2"
                          href={section("applications")}
                        >
                          Проверить заявку
                        </Link>
                      )}
                    </div>
                    <div className="desk-actions">
                      {active === "students" && (
                        <Link
                          prefetch={false}
                          className="action primary"
                          href={passport(row.id)}
                        >
                          Паспорт и код
                        </Link>
                      )}
                      <button
                        className="action"
                        disabled={busy}
                        onClick={() => {
                          reset();
                          setDraft({ ...r });
                          setEditing(row.id);
                        }}
                      >
                        Изменить
                      </button>
                      {active === "students" && (
                        <button
                          className="action"
                          disabled={busy}
                          onClick={() => {
                            reset();
                            const v = db.verifiedBirthDates?.[row.id];
                            setBirth(
                              v?.date ??
                                db.applications.find(
                                  (a) => a.studentId === row.id,
                                )?.birthDate ??
                                "",
                            );
                            setConsent(!!v?.teenChatAllowed);
                            setEditing("birth:" + row.id);
                          }}
                        >
                          Дата рождения
                        </button>
                      )}
                    </div>
                    <details>
                      <summary>Другие действия</summary>
                      <button
                        className="action danger"
                        disabled={busy}
                        onClick={() => {
                          if (
                            confirm(
                              "Удалить «" +
                                title +
                                "»? Восстановить запись через меню нельзя.",
                            )
                          )
                            void save("delete", row.id);
                        }}
                      >
                        Удалить запись
                      </button>
                    </details>
                  </article>
                );
              })
            : applications.slice(0, limit).map((a) => {
                const linked =
                  a.studentId && db.students.some((s) => s.id === a.studentId);
                function status(value: string) {
                  if (
                    confirm(
                      "Изменить заявку «" +
                        a.fullName +
                        "»?" +
                        (a.selfRegistered && value !== "accepted"
                          ? " Вход ученика будет закрыт."
                          : ""),
                    )
                  )
                    void save("status", a.id, { status: value });
                }
                return (
                  <article className="panel desk-record" key={a.id}>
                    <div>
                      <span className="tag">
                        {statuses[a.status]} · {date(a.createdAt)}
                      </span>
                      <h2>{a.fullName}</h2>
                      <p>Контакт — {a.contact}</p>
                      <p>
                        {a.birthDate
                          ? "Дата рождения — " + date(a.birthDate)
                          : "Возраст — " + (a.age || "не указан")}
                      </p>
                      <p>Разряд — {a.rank || a.experience || "не указан"}</p>
                      {a.trainerName && <p>Тренер — {a.trainerName}</p>}
                    </div>
                    <div className="desk-actions">
                      {a.status === "declined" ? (
                        <button
                          className="action"
                          disabled={busy}
                          onClick={() => status("new")}
                        >
                          Вернуть в новые
                        </button>
                      ) : (
                        <>
                          {(!linked || a.status === "new") && (
                            <button
                              className="action primary"
                              disabled={busy}
                              onClick={() => {
                                if (
                                  confirm(
                                    "Принять заявку «" +
                                      a.fullName +
                                      "»? " +
                                      (linked
                                        ? "Подтвердится профиль ученика."
                                        : "Будет создан профиль ученика.") +
                                      " Оплата проверяется отдельно.",
                                  )
                                )
                                  void save("enroll", a.id);
                              }}
                            >
                              {linked
                                ? "Принять заявку"
                                : "Принять и создать профиль"}
                            </button>
                          )}
                          {linked && a.studentId && (
                            <Link
                              href={passport(a.studentId)}
                              className="action"
                              prefetch={false}
                            >
                              Открыть паспорт
                            </Link>
                          )}
                          {a.status === "new" && (
                            <button
                              className="action danger"
                              disabled={busy}
                              onClick={() => status("declined")}
                            >
                              Отклонить
                            </button>
                          )}
                        </>
                      )}
                    </div>
                    {a.status === "accepted" && (
                      <details>
                        <summary>Изменить решение</summary>
                        <div className="desk-actions">
                          <button
                            className="action"
                            disabled={busy}
                            onClick={() => status("new")}
                          >
                            Вернуть в новые
                          </button>
                          <button
                            className="action danger"
                            disabled={busy}
                            onClick={() => status("declined")}
                          >
                            Отклонить
                          </button>
                        </div>
                      </details>
                    )}
                  </article>
                );
              })}
          {count > limit && (
            <button className="action" onClick={() => setLimit(limit + 20)}>
              Показать ещё
            </button>
          )}
        </>
      )}
    </main>
  );
}
