"use client";
import { tier, levels } from "@/lib/training";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import ChessBoard, { labels } from "@/components/chess/ChessBoard";
import {
  fromFEN,
  toFEN,
  apply,
  legalMoves,
  square,
  START_FEN,
  type Move,
} from "@/lib/chess";
import type { WorkoutData } from "@/lib/workouts";
import "./workouts.css";

type Task = WorkoutData["practice"][number];
type Answer = {
  stats: WorkoutData["stats"];
  record: Task["record"];
  correct: boolean;
};
const code = (m: Move) => square(m.from) + square(m.to) + (m.promotion || "");
const date = (d: string) => d.split("-").reverse().join(".");
const side = (fen: string) => (fromFEN(fen).turn === "w" ? "белых" : "чёрных");
async function send<T>(body?: object): Promise<T> {
  const res = await fetch("/api/workouts", {
    cache: "no-store",
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Повторите попытку");
  return data;
}
function Board({
  fen,
  flip,
  disabled,
  onMove,
}: {
  fen: string;
  flip: boolean;
  disabled: boolean;
  onMove: (m: Move) => void;
}) {
  const position = useMemo(() => fromFEN(fen), [fen]);
  const [sel, set] = useState<number | null>(null),
    [choices, choose] = useState<Move[]>([]),
    [note, notify] = useState("");
  function play(m: Move) {
    choose([]);
    set(null);
    notify("");
    onMove(m);
  }
  function drop(from: number, to: number) {
    const moves = legalMoves(position, from).filter((m) => m.to === to);
    if (moves.length === 1) play(moves[0]);
    else if (moves.length) choose(moves);
    else notify("Сюда ходить нельзя. Выберите подсвеченное поле.");
  }
  function tap(i: number) {
    notify("");
    if (position.board[i]?.[0] === position.turn) set(sel === i ? null : i);
    else if (sel !== null) drop(sel, i);
    else notify("Сначала выберите фигуру своего цвета.");
  }
  return (
    <div className="board-wrap">
      <ChessBoard
        position={position}
        flipped={flip}
        enabled={!disabled && !choices.length}
        selected={sel}
        available={sel === null ? [] : legalMoves(position, sel)}
        onSelect={set}
        onTap={tap}
        onDrop={drop}
      />
      {choices.length > 0 && (
        <div className="work-buttons">
          {choices.map((m) => (
            <button
              type="button"
              key={m.promotion}
              className="action"
              onClick={() => play(m)}
            >
              {labels[m.promotion!]}
            </button>
          ))}
          <button type="button" className="action" onClick={() => choose([])}>
            Отмена
          </button>
        </div>
      )}
      {note && <p role="status">{note}</p>}
    </div>
  );
}

function Practice({
  tasks,
  stats,
  update,
}: {
  tasks: Task[];
  stats: WorkoutData["stats"];
  update: (
    id: string,
    record: Task["record"],
    stats: WorkoutData["stats"],
  ) => void;
}) {
  const [current, open] = useState(""),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [replay, setReplay] = useState(false);
  const [level, setLevel] = useState(""),
    [filter, setFilter] = useState(""),
    [limit, more] = useState(8),
    [topic, setTopic] = useState("");
  const daily = tasks.find((t) => t.id.startsWith("daily-"));
  const bank = tasks.filter((t) => !t.homework && t !== daily);
  const filtered = bank.filter(
    (t) =>
      (!level || tier(t.id) === Number(level)) &&
      (!topic ||
        t.id.startsWith(topic) ||
        (topic === "mate-" &&
          ["rook", "fool", "guard", "promotion"].includes(t.id)) ||
        (topic === "queen-" && ["knight", "bishop"].includes(t.id)) ||
        (topic === "opening" && t.id === "castle")) &&
      (!filter || Boolean(t.record.solved) === (filter === "done")),
  );
  const task = tasks.find((t) => t.id === current);
  function pick(id: string) {
    say("");
    open(id);
    setReplay(false);
    window.scrollTo(0, 0);
  }
  async function move(t: Task, m: Move) {
    if (busy) return;
    wait(true);
    say("");
    try {
      const a = await send<Answer>({
        action: "move",
        id: t.id,
        step: t.record.step,
        move: code(m),
      });
      update(t.id, a.record, a.stats);
      say(
        !a.correct
          ? "Ход " +
              square(m.from) +
              " → " +
              square(m.to) +
              " допустим, но цель не достигнута. Попробуйте ещё раз."
          : a.record.solved
            ? ""
            : "Верно! Соперник ответил. Ваш следующий ход.",
      );
    } catch (e) {
      say(e instanceof Error ? e.message : "Проверьте соединение.");
    } finally {
      wait(false);
    }
  }
  if (task) {
    const r = task.record,
      next = (task.homework ? tasks.filter((t) => t.homework) : filtered).find(
        (t) => !t.record.solved,
      );
    return (
      <>
        <button
          className="action w-fit"
          disabled={busy}
          onClick={() => pick("")}
        >
          ← Все задания
        </button>
        <div className="work-solve">
          <header>
            <h1>{task.title}</h1>
            <p className="work-goal">{task.prompt}</p>
          </header>
          <Board
            key={task.id + String(replay)}
            fen={replay ? task.fen : r.fen}
            flip={side(task.fen) === "чёрных"}
            disabled={busy || !!r.solved}
            onMove={(m) => move(task, m)}
          />
          <aside className="panel grid gap-4">
            <div aria-live="polite" className="work-response">
              {busy ? "Проверяем ход…" : message}
            </div>
            {!!r.solved ? (
              <>
                <h2 className="text-primary">
                  ✓ Задание выполнено · +{task.xp} XP
                </h2>
                <p>
                  Результат сохранён. Ходов с ошибкой —{" "}
                  {r.attempts - 1 - r.step / 2}.
                </p>
                {r.last && (
                  <strong>
                    Ваш ход · {r.last.slice(0, 2)} → {r.last.slice(2, 4)}
                  </strong>
                )}
                <button className="action" onClick={() => setReplay(!replay)}>
                  {replay ? "Показать итог" : "Начальная позиция"}
                </button>
                {next && (
                  <button
                    className="action primary"
                    onClick={() => pick(next.id)}
                  >
                    Следующее задание →
                  </button>
                )}
              </>
            ) : (
              <>
                <h2>Ход {side(r.fen)}</h2>
                <p>
                  Нажмите на фигуру, затем на поле для хода. Можно и перетащить
                  фигуру.
                </p>
                <p className="muted">Сделано ходов · {r.attempts}</p>
                {task.hint && (
                  <details>
                    <summary>Показать подсказку</summary>
                    <p>{task.hint}</p>
                  </details>
                )}
              </>
            )}
          </aside>
        </div>
      </>
    );
  }
  const solved = tasks.filter((t) => t.record.solved).length;
  return (
    <>
      <div className="work-top">
        <h1>Мои задания</h1>
        <button className="action" onClick={() => window.location.reload()}>
          Обновить список
        </button>
      </div>

      <div className="training-summary panel">
        <div>
          <strong>
            Уровень {1 + Math.floor(stats.xp / 100)} · {stats.xp} XP
          </strong>
          <progress
            value={stats.xp % 100}
            max={100}
            aria-label="Опыт на уровне"
          />
          До следующего уровня ещё {100 - (stats.xp % 100)} XP
        </div>
        <div>
          <strong>Серия дней · {stats.streak}</strong>
          {stats.active
            ? "Сегодня уже тренировались"
            : "Решите сегодня одну задачу"}
        </div>
        <div>
          <strong>
            Решено {solved} из {tasks.length}
          </strong>
          Задания в текущем списке
        </div>
      </div>
      {daily && (
        <section className="training-day">
          <div>
            <b>ЗАДАЧА ДНЯ · +30 XP</b>
            <h2>{daily.title}</h2>
            <p>{daily.prompt}</p>
            <small>Новая позиция в 00:00 по Павлодару</small>
          </div>
          <button className="action" onClick={() => pick(daily.id)}>
            {daily.record.solved
              ? "✓ Решено · Итог"
              : daily.record.attempts
                ? "Продолжить задачу дня"
                : "Решить задачу дня"}
          </button>
        </section>
      )}
      {[true, false].map((homework) => {
        const list = homework
          ? tasks.filter((t) => t.homework)
          : filtered.slice(0, limit);
        return (
          <section key={String(homework)}>
            <h2>{homework ? "От тренера" : "Самостоятельная тренировка"}</h2>
            {!homework && (
              <>
                <div className="training-filter">
                  <label>
                    Сложность и разряд
                    <select
                      className="field"
                      value={level}
                      onChange={(e) => {
                        setLevel(e.target.value);
                        more(8);
                      }}
                    >
                      <option value="">Все уровни</option>
                      {levels.map((l, i) => (
                        <option key={l} value={i}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Тема
                    <select
                      className="field"
                      value={topic}
                      onChange={(e) => {
                        setTopic(e.target.value);
                        more(8);
                      }}
                    >
                      <option value="">Все темы</option>
                      <option value="queen-">Взятие ферзя</option>
                      <option value="mate-">Мат в один ход</option>
                      <option value="fork-">Вилка конём</option>
                      <option value="two-">Мат в два хода</option>
                      <option value="opening">Дебют и рокировка</option>
                    </select>
                  </label>
                  <label>
                    Статус
                    <select
                      className="field"
                      value={filter}
                      onChange={(e) => {
                        setFilter(e.target.value);
                        more(8);
                      }}
                    >
                      <option value="">Все задачи</option>
                      <option value="todo">Осталось решить</option>
                      <option value="done">Решённые</option>
                    </select>
                  </label>
                </div>
                <p className="muted">
                  Подходит {filtered.length} из {bank.length} · Разряды указаны
                  ориентировочно.
                </p>
                {!list.length && (
                  <button
                    className="action"
                    onClick={() => {
                      setLevel("");
                      setFilter("");
                      setTopic("");
                    }}
                  >
                    Сбросить фильтры
                  </button>
                )}
              </>
            )}
            {homework && !list.length && (
              <p className="muted">
                Новых заданий от тренера пока нет. Выберите задачу ниже.
              </p>
            )}
            <div className="work-grid">
              {list.map((t, i) => (
                <article className="panel grid gap-3" key={t.id}>
                  <div className="work-top">
                    <span className="eyebrow">
                      {t.due ? "До " + date(t.due) : "Задача " + (i + 1)}
                    </span>
                    <span>
                      {t.record.solved
                        ? "✓ Решено"
                        : t.record.attempts
                          ? "В процессе"
                          : "Ход " + side(t.fen)}
                    </span>
                  </div>
                  <h3>{t.title}</h3>
                  <small>
                    {!homework && levels[tier(t.id)] + " · "}+{t.xp} XP
                  </small>
                  <p>{t.prompt}</p>
                  <button
                    className={
                      "action self-end " + (t.record.solved ? "" : "primary")
                    }
                    onClick={() => pick(t.id)}
                  >
                    {t.record.solved
                      ? "Посмотреть результат"
                      : t.record.attempts
                        ? "Продолжить"
                        : "Решить на доске"}
                  </button>
                </article>
              ))}
            </div>
            {!homework && limit < filtered.length && (
              <button className="action mt-4" onClick={() => more(limit + 8)}>
                Показать ещё
              </button>
            )}
          </section>
        );
      })}
    </>
  );
}
function Assign({
  data,
  done,
  cancel,
}: {
  data: WorkoutData;
  done: (d: WorkoutData) => void;
  cancel: () => void;
}) {
  const presets = data.presets;
  const [preset, select] = useState(presets[0]),
    [raw, setRaw] = useState(START_FEN),
    [line, setLine] = useState<Move[]>([]),
    [goal, setGoal] = useState("line"),
    [scope, setScope] = useState("one"),
    [busy, wait] = useState(false),
    [error, say] = useState("");
  const custom = preset.id === "custom",
    fen = custom ? raw.trim() : preset.fen;
  const groups = Array.from(new Set(data.students.map((s) => s.group)));
  const board = useMemo(() => {
    try {
      if (!fen) return null;
      const start = fromFEN(fen);
      return {
        fen: toFEN(line.reduce((p, m) => apply(p, m), start)),
        flip: start.turn === "b",
      };
    } catch {
      return null;
    }
  }, [fen, line]);
  return (
    <form
      className="grid gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget));
        if (
          !confirm(
            "Выдать задание «" +
              values.title +
              "»? " +
              (scope === "all"
                ? "Его получат все ученики в вашем списке."
                : ""),
          )
        )
          return;
        wait(true);
        say("");
        try {
          done(
            await send<WorkoutData>({
              ...values,
              action: "assign",
              scope,
              preset: preset.id,
              fen,
              goal,
              line: line.map(code),
            }),
          );
        } catch (e) {
          say(e instanceof Error ? e.message : "Попробуйте снова");
        } finally {
          wait(false);
        }
      }}
    >
      <h1>Выдать задание</h1>
      <section className="panel grid gap-4">
        <h2>1. Выберите задачу</h2>
        <label>
          Готовые позиции или своя задача
          <select
            className="field"
            value={preset.id}
            onChange={(e) => {
              setLine([]);
              say("");
              select(
                presets.find((p) => p.id === e.target.value) ?? {
                  id: "custom",
                  title: "",
                  prompt: "",
                  hint: "",
                  fen: "",
                },
              );
            }}
          >
            {levels.map((l, i) => (
              <optgroup label={l} key={l}>
                {presets
                  .filter((p) => tier(p.id) === i)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
              </optgroup>
            ))}
            <option value="custom">Своя позиция и решение</option>
          </select>
        </label>
        {custom && (
          <>
            <label>
              Начальная позиция (FEN)
              <textarea
                className="field"
                rows={3}
                required
                maxLength={160}
                value={raw}
                onChange={(e) => {
                  setRaw(e.target.value);
                  setLine([]);
                }}
              />
            </label>
            <p>
              Оставьте начальную позицию или вставьте FEN из разобранной партии.
            </p>
            <label>
              Как проверить решение
              <select
                className="field"
                value={goal}
                onChange={(e) => {
                  setGoal(e.target.value);
                  setLine([]);
                }}
              >
                <option value="line">Повторить мои ходы</option>
                <option value="mate">Любой мат в один ход</option>
                <option value="queen">Любое взятие ферзя</option>
              </select>
            </label>
          </>
        )}
        <div className="work-split">
          {board ? (
            <Board
              key={preset.id + fen + line.length + goal}
              fen={board.fen}
              flip={board.flip}
              disabled={!custom || goal !== "line" || line.length >= 11}
              onMove={(m) => setLine([...line, m])}
            />
          ) : (
            <p role="alert">Проверьте запись позиции.</p>
          )}
          <div key={preset.id} className="grid gap-3">
            {board && (
              <strong>Начинают {board.flip ? "чёрные" : "белые"}</strong>
            )}
            {custom && goal === "line" && (
              <>
                <strong>
                  {line.length % 2
                    ? "Покажите ответ соперника или завершите запись"
                    : "Покажите ход ученика на доске"}
                </strong>
                <p>
                  Сайт сыграет за соперника. Запишите одну линию, до шести ходов
                  ученика.
                </p>
                <p>
                  {line
                    .map((m, i) => (i % 2 ? "Ответ " : "Ход ") + code(m))
                    .join(" · ")}
                </p>
                <button
                  type="button"
                  className="action"
                  disabled={!line.length}
                  onClick={() => setLine(line.slice(0, -1))}
                >
                  Отменить ход
                </button>
              </>
            )}
            <label>
              Название
              <input
                className="field"
                name="title"
                required
                maxLength={100}
                defaultValue={preset.title}
              />
            </label>
            <label>
              Что нужно сделать
              <textarea
                className="field"
                rows={3}
                name="prompt"
                maxLength={600}
                required
                defaultValue={preset.prompt}
              />
            </label>
            <label>
              Подсказка (необязательно)
              <textarea
                className="field"
                rows={3}
                name="hint"
                maxLength={240}
                defaultValue={preset.hint}
              />
            </label>
          </div>
        </div>
      </section>
      <section className="panel grid gap-4">
        <h2>2. Кому выдать</h2>
        <label>
          Получатели
          <select
            className="field"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          >
            <option value="one">Один ученик</option>
            <option value="group">Группа</option>
            <option value="all">
              Все мои ученики ({data.students.length})
            </option>
          </select>
        </label>
        {scope !== "all" && (
          <label>
            {scope === "one" ? "Ученик" : "Группа"}
            <select
              key={scope}
              className="field"
              name="target"
              defaultValue=""
              required
            >
              <option value="">Выберите из списка</option>
              {scope === "one"
                ? data.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} · {s.group}
                    </option>
                  ))
                : groups.map((g) => <option key={g}>{g}</option>)}
            </select>
          </label>
        )}
        <label>
          Срок (необязательно)
          <input name="due" className="field" type="date" />
        </label>
        <p className="muted">
          После срока ученик по-прежнему сможет решить задачу.
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="work-buttons">
          <button
            className="action primary"
            disabled={
              busy ||
              !board ||
              (custom && goal === "line" && line.length % 2 === 0)
            }
          >
            {busy ? "Сохраняем…" : "Выдать задание"}
          </button>
          <button
            type="button"
            className="action"
            disabled={busy}
            onClick={cancel}
          >
            Отмена
          </button>
        </div>
      </section>
    </form>
  );
}
export default function Workouts({ admin = false }: { admin?: boolean }) {
  const [data, update] = useState<WorkoutData>(),
    [editing, edit] = useState(false),
    [message, say] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    let active = true;
    send<WorkoutData>()
      .then((d) => {
        if (active) update(d);
      })
      .catch((e) => {
        if (active) say(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  async function refresh(body?: object) {
    wait(true);
    say("");
    try {
      update(await send<WorkoutData>(body));
      say("Список обновлён.");
    } catch (e) {
      say(e instanceof Error ? e.message : "Обновите страницу");
    } finally {
      wait(false);
    }
  }
  return (
    <div className={"workouts " + (admin ? "" : "shell section-space")}>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      {!data ? (
        message ? (
          <button className="action" onClick={() => refresh()}>
            Повторить
          </button>
        ) : (
          <p>Загружаем задачи…</p>
        )
      ) : data.role === "student" ? (
        <Practice
          tasks={data.practice}
          stats={data.stats}
          update={(id, record, stats) =>
            update({
              ...data,
              stats,
              practice: data.practice.map((t) =>
                t.id === id ? { ...t, record } : t,
              ),
            })
          }
        />
      ) : editing ? (
        <Assign
          data={data}
          cancel={() => edit(false)}
          done={(d) => {
            update(d);
            edit(false);
            say("Задание выдано. Результаты появятся в списке ниже.");
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <>
          <h1>Задания и результаты</h1>
          <p>
            Выберите готовую задачу или покажите решение на доске. Сайт проверит
            ходы каждого ученика.
          </p>
          <div className="work-buttons">
            <button
              className="action primary"
              disabled={busy || !data.students.length}
              onClick={() => {
                edit(true);
                say("");
              }}
            >
              ＋ Добавить задание
            </button>
            <button
              className="action"
              disabled={busy}
              onClick={() => refresh()}
            >
              Обновить результаты
            </button>
          </div>
          {!data.students.length && (
            <p>
              Сначала добавьте учеников или попросите администратора закрепить
              их за тренером.
            </p>
          )}
          {!data.assigned.length && (
            <p className="panel">Вы пока не выдавали задания.</p>
          )}
          {data.assigned.map((t) => (
            <article key={t.id} className="panel grid gap-3">
              <div className="work-top">
                <h2>{t.title}</h2>
                {t.archived && <strong>В архиве</strong>}
              </div>
              <p>{t.prompt}</p>
              <p>
                {t.due ? "До " + date(t.due) + " · " : ""}Решили{" "}
                {t.results.filter((s) => s.record?.solved).length} из{" "}
                {t.results.length}
              </p>
              <details>
                <summary>Результаты учеников</summary>
                {t.results.map((s) => (
                  <div key={s.id} className="work-result">
                    <strong>
                      {s.name} · {s.group}
                    </strong>
                    <p>
                      {s.record?.solved
                        ? "Решено · " +
                          new Date(s.record.solved).toLocaleString("ru-RU", {
                            timeZone: "Asia/Almaty",
                          })
                        : s.record
                          ? "В процессе"
                          : "Не начинал"}
                    </p>
                    {s.record && (
                      <p>
                        Сделано ходов — {s.record.attempts} · Последний ход —{" "}
                        {s.record.last}
                      </p>
                    )}
                  </div>
                ))}
              </details>
              <button
                className="action w-fit"
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      t.archived
                        ? "Вернуть задачу ученикам?"
                        : "Скрыть задание у учеников? Результаты сохранятся.",
                    )
                  )
                    void refresh({
                      action: "archive",
                      id: t.id,
                      archived: !t.archived,
                    });
                }}
              >
                {t.archived ? "Вернуть из архива" : "Убрать в архив"}
              </button>
            </article>
          ))}
          {admin && (
            <Link className="action w-fit" href="/dashboard?section=oldTasks">
              Старые текстовые задания
            </Link>
          )}
        </>
      )}
    </div>
  );
}
