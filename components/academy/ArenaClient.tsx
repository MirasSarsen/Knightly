"use client";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import type { Lobby } from "@/lib/arena";
import { timeControls } from "@/lib/time-control";

async function request(id: string, body?: object): Promise<Lobby> {
  const res = await fetch(
    "/api/arena" + (id ? "?event=" + encodeURIComponent(id) : ""),
    {
      cache: "no-store",
      ...(body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ event: id, ...body }),
          }
        : {}),
    },
  );
  const d = await res.json();
  if (!res.ok) throw Error(d.error || "Повторите попытку");
  return d;
}
const status = (a: Lobby["events"][number]) =>
  a.finished
    ? "Завершён"
    : a.round
      ? "Тур " + a.round + " из " + a.count
      : "Регистрация";
export default function ArenaClient({
  id,
  mine,
}: {
  id: string;
  mine: boolean;
}) {
  const [data, setData] = useState<Lobby>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [now, setNow] = useState(0);
  const changing = useRef(false),
    version = useRef(0);
  useEffect(() => {
    let alive = true,
      loading = false;

    async function refresh() {
      if (loading || document.hidden || changing.current) return;
      loading = true;
      const ticket = version.current;
      try {
        const d = await request(id);
        if (alive && ticket === version.current) {
          setData(d);
          setNow(Date.now());
        }
      } catch (e) {
        if (alive && ticket === version.current)
          setError(e instanceof Error ? e.message : "Нет соединения");
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = setInterval(refresh, id ? 6000 : 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [id]);
  const a = data?.event,
    student = data?.role === "student",
    coach = data?.role === "coach";
  async function act(action: string, values: object = {}, confirm?: string) {
    if (changing.current || (confirm && !window.confirm(confirm))) return;
    changing.current = true;
    version.current++;
    setBusy(true);
    setError("");
    try {
      const d = await request(a?.id || "", { action, ...values });
      if (action === "create" || action === "cancel") {
        location.assign("/arena" + (d.event ? "?event=" + d.event.id : ""));
        return;
      }
      setData(d);
      setNow(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      changing.current = false;
      setBusy(false);
    }
  }
  const visible =
    data?.events.filter((item) => !mine || item.joined || item.owner) ?? [];
  const name = (id: string) =>
    a?.rows.find((p) => p.id === id)?.name ?? "Участник";
  return (
    <div className="shell section-space arena">
      <Link
        className="action w-fit"
        href={a || !data ? "/arena" : "/tournaments"}
        prefetch={false}
      >
        ← {a || !data ? "Все онлайн-турниры" : "Календарь турниров"}
      </Link>
      <div className="page-heading">
        <span className="eyebrow">Академия · Турниры</span>
        <h1>{a?.title || "Онлайн-турниры"}</h1>
        <p>
          {a
            ? [
                a.qualifying ? "Квалификационный" : "Товарищеский",
                a.swiss ? "Швейцарская система" : "Круговая система",
                a.control,
                status(a),
              ].join(" · ")
            : "Выберите турнир или организуйте свой. Результаты партий появляются здесь автоматически."}
        </p>
      </div>
      {error && (
        <div role="alert" className="panel error">
          {error}{" "}
          <button className="action" onClick={() => location.reload()}>
            Обновить
          </button>
        </div>
      )}
      {!data && !error && <p role="status">Загружаем турниры…</p>}
      {data && !a && (
        <>
          {(coach || student) && (
            <details className="panel">
              <summary className="text-xl font-bold cursor-pointer text-primary">
                ＋ Создать турнир
              </summary>
              <form
                className="grid gap-4 mt-5"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void act("create", {
                    title: f.get("title"),
                    limit: Number(f.get("limit")),
                    control: f.get("control"),
                    swiss: f.get("format") === "swiss",
                    password: f.get("password"),
                    qualifying: f.has("qualifying"),
                  });
                }}
              >
                <label>
                  Название
                  <input
                    className="field"
                    name="title"
                    placeholder="Например, Кубок субботы"
                    required
                    minLength={3}
                    maxLength={70}
                  />
                </label>
                <div className="grid gap-4 sm:grid-cols-3">
                  <label>
                    Система
                    <select className="field" name="format">
                      <option value="round">Круговая</option>
                      <option value="swiss">Швейцарская</option>
                    </select>
                  </label>
                  <label>
                    Контроль
                    <select
                      className="field"
                      name="control"
                      defaultValue="10+5"
                    >
                      {timeControls.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Места
                    <input
                      className="field"
                      name="limit"
                      type="number"
                      min={2}
                      max={16}
                      defaultValue={8}
                      required
                    />
                  </label>
                </div>
                <p className="muted">
                  В круговой системе каждый играет с каждым. В швейцарской
                  соперники подбираются по очкам, до четырёх туров. На
                  подключение к партии даётся пять минут.
                </p>
                <label>
                  Пароль для входа в турнир
                  <input
                    className="field"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Необязательно, от 6 символов"
                    minLength={6}
                    maxLength={64}
                  />
                </label>
                {coach && (
                  <label>
                    <input type="checkbox" name="qualifying" /> Квалификационный
                    турнир с сертификатами академии
                  </label>
                )}
                <button className="action primary" disabled={busy}>
                  Открыть регистрацию
                </button>
              </form>
            </details>
          )}
          <Link
            href={mine ? "/arena" : "/arena?mine=1"}
            className="action w-fit"
            prefetch={false}
          >
            {mine ? "Все турниры" : "Мои турниры и сертификаты"}
          </Link>
          {!visible.length && (
            <p className="panel">
              {mine
                ? "Вы ещё не участвовали в турнирах."
                : "Турниров пока нет."}
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {visible.map((item) => (
              <Link
                href={"/arena?event=" + item.id}
                key={item.id}
                prefetch={false}
                className="panel grid gap-3 hover:border-primary"
              >
                <span className="eyebrow">
                  {status(item)}{" "}
                  {item.owner
                    ? "· Вы организатор"
                    : item.joined
                      ? "· Вы участвуете"
                      : ""}
                </span>
                <strong className="text-2xl">{item.title}</strong>
                {item.hasCertificate && (
                  <strong className="text-primary">Сертификат готов</strong>
                )}
                <p>
                  {item.qualifying ? "Квалификационный" : "Товарищеский"} ·{" "}
                  {item.swiss ? "Швейцарский" : "Круговой"} · {item.control}
                </p>
                <p>
                  {item.size} из {item.limit} участников{" "}
                  {item.locked ? "· По паролю" : ""}
                </p>
              </Link>
            ))}
          </div>
        </>
      )}
      {a && (
        <>
          {!a.round && (
            <section className="panel grid gap-3">
              <h2>
                Регистрация · {a.size} из {a.limit}
              </h2>
              {a.joined && (
                <p>
                  Вы в списке участников. Когда организатор начнёт турнир, здесь
                  появится ваша партия.
                </p>
              )}
              {student && !a.joined && (
                <form
                  className="grid gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void act("join", {
                      password: new FormData(e.currentTarget).get("password"),
                    });
                  }}
                >
                  {a.locked && (
                    <label>
                      Пароль турнира
                      <input
                        type="password"
                        name="password"
                        className="field"
                        required
                        maxLength={64}
                      />
                    </label>
                  )}
                  <button
                    disabled={busy || a.size >= a.limit}
                    className="action primary"
                  >
                    {a.size >= a.limit ? "Мест нет" : "Участвовать"}
                  </button>
                </form>
              )}
              {a.joined && !a.owner && (
                <button
                  className="action"
                  disabled={busy}
                  onClick={() => act("leave")}
                >
                  Сняться с турнира
                </button>
              )}
              {a.owner && (
                <div className="flex flex-wrap gap-3">
                  <button
                    disabled={busy || a.size < 2}
                    className="action primary"
                    onClick={() =>
                      act(
                        "start",
                        {},
                        "Закрыть регистрацию и начать первый тур?",
                      )
                    }
                  >
                    Начать турнир
                  </button>
                  <button
                    className="action"
                    disabled={busy}
                    onClick={() => act("cancel", {}, "Отменить турнир?")}
                  >
                    Отменить турнир
                  </button>
                </div>
              )}
            </section>
          )}
          {a.finished && (
            <div className="panel">
              <span className="eyebrow">Итоги турнира</span>
              <h2>Первое место · {a.rows[0].name}</h2>
              {a.qualifying && (
                <p>
                  Тренер может подтвердить участие после партии, в которой оба
                  игрока сделали ход. Электронный сертификат академии не
                  присваивает спортивный разряд.
                </p>
              )}
            </div>
          )}
          {[...a.rounds].reverse().map((round, i) => (
            <details key={a.round - i} open={i === 0} className="panel">
              <summary className="cursor-pointer text-xl font-bold">
                Тур {a.round - i} · завершено{" "}
                {round.boards.filter((g) => g.score).length} из{" "}
                {round.boards.length}
              </summary>
              {round.boards.map((g, n) => (
                <div className="arena-board" key={g.id}>
                  <div>
                    <small className="muted">
                      Доска {n + 1} · Белые / чёрные
                    </small>
                    <p>
                      {name(g.w)} — {name(g.b)}
                    </p>
                  </div>
                  {g.score ? (
                    <strong>
                      {g.score}
                      {g.technical ? " · неявка" : ""}
                    </strong>
                  ) : (
                    <>
                      <span>Ожидаем результат</span>
                      {g.mine && (
                        <Link
                          className="action primary"
                          prefetch={false}
                          href={
                            "/online-game/multiplayer?event=" +
                            a.id +
                            "&board=" +
                            g.id
                          }
                        >
                          Играть
                        </Link>
                      )}
                      {a.owner && now - round.at >= 300000 && (
                        <button
                          className="action"
                          disabled={busy}
                          onClick={() =>
                            act(
                              "absent",
                              { board: g.id },
                              "Засчитать неявку? При отсутствии обоих игроков каждый получит ноль.",
                            )
                          }
                        >
                          Проверить неявку
                        </button>
                      )}
                    </>
                  )}
                </div>
              ))}
              {round.bye && (
                <p className="mt-3">
                  Без пары · {name(round.bye)}{" "}
                  {a.swiss ? "(+1 очко)" : "(отдых)"}
                </p>
              )}
            </details>
          ))}
          <section className="panel grid gap-3">
            <h2>{a.round ? "Турнирная таблица" : "Список участников"}</h2>
            {a.round > 0 && (
              <p className="muted">
                При равных очках учитываются сумма очков соперников (Бухгольц),
                число побед и стартовый жребий.
              </p>
            )}
            {a.rows.map((p, i) => (
              <div className="arena-board" key={p.id}>
                <div>
                  <strong>
                    {i + 1}. {p.name}
                    {p.me ? " · Вы" : ""}
                  </strong>
                  {a.round > 0 && (
                    <p className="muted">
                      Победы {p.wins} · Бухгольц {p.buchholz}
                    </p>
                  )}
                </div>
                {a.round > 0 && (
                  <strong className="text-primary text-xl">
                    {p.points} очк.
                  </strong>
                )}
                {!a.round && a.owner && !p.me && (
                  <button
                    className="action"
                    disabled={busy}
                    onClick={() =>
                      act(
                        "remove",
                        { player: p.id },
                        "Убрать участника из списка?",
                      )
                    }
                  >
                    Убрать
                  </button>
                )}
                {p.cert?.revoked ? (
                  <span>Отозван</span>
                ) : p.cert ? (
                  <>
                    <Link
                      className="action primary"
                      prefetch={false}
                      href={"/verify/" + p.cert.number}
                    >
                      Сертификат
                    </Link>
                    {a.owner && (
                      <button
                        className="action"
                        disabled={busy}
                        onClick={() =>
                          act(
                            "revoke",
                            { player: p.id },
                            "Отозвать сертификат навсегда?",
                          )
                        }
                      >
                        Отозвать
                      </button>
                    )}
                  </>
                ) : (
                  !!a.finished &&
                  coach &&
                  a.owner &&
                  a.qualifying &&
                  p.played > 0 && (
                    <button
                      className="action primary"
                      disabled={busy}
                      onClick={() =>
                        act(
                          "issue",
                          { player: p.id },
                          "Подтвердить участие и выдать сертификат?",
                        )
                      }
                    >
                      Выдать сертификат
                    </button>
                  )
                )}
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
