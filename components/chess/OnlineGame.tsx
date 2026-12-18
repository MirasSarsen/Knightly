"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { watchRoom } from "@/lib/room-realtime";
import RatingLobby from "./RatingLobby";
import ChessBoard, { labels } from "./ChessBoard";
import { fromFEN, legalMoves, status, square, type Move } from "@/lib/chess";
import type { RoomResponse, RoomSession, RoomView } from "@/lib/online-types";
import { timeControls, type TimeControl } from "@/lib/time-control";
const api = "/api/chess/rooms";
const storage = "knightly-online-v1";
const messages = {
  playing: "Партия продолжается",
  check: "Шах!",
  checkmate: "Мат",
  stalemate: "Пат — ничья",
  "draw-material": "Ничья: недостаточно материала",
  "draw-50": "Ничья: 50 ходов",
  "draw-repetition": "Ничья: троекратное повторение",
};
class RequestError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
async function request(
  path: string,
  body?: object,
  token?: string,
  signal?: AbortSignal,
): Promise<RoomResponse> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, 10000);
  try {
    const res = await fetch(path, {
      method: body ? "POST" : "GET",
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { "x-room-token": token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok)
      throw new RequestError(data.error || "Ошибка подключения.", res.status);
    return data;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}
const colorName = (c: "w" | "b") => (c === "w" ? "белые" : "чёрные");
function ClockPanel({
  clock,
  own,
  joined,
}: {
  clock: NonNullable<RoomView["clock"]>;
  own: "w" | "b";
  joined: boolean;
}) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = performance.now();
    if (!clock.running) return;
    const timer = setInterval(() => setElapsed(performance.now() - start), 100);
    return () => clearInterval(timer);
  }, [clock]);
  const fmt = (n: number) => {
    const seconds = Math.ceil(Math.max(0, n) / 1000);
    return `${Math.floor(seconds / 60)
      .toString()
      .padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
  };
  return (
    <section className="panel mb-3">
      <p className="muted">
        {clock.control} ·{" "}
        {joined
          ? "Время сервера"
          : "Часы запустятся после подключения обоих игроков"}
      </p>
      <div className="grid grid-cols-2 gap-3 mt-2">
        {(["w", "b"] as const).map((c) => (
          <div
            key={c}
            className="panel"
            style={{ borderColor: clock.running === c ? "#10b981" : undefined }}
          >
            <span>
              {c === own ? "Вы" : "Соперник"} · {colorName(c)}
            </span>
            <div className="text-3xl font-bold tabular-nums">
              {fmt(clock[c] - (clock.running === c ? elapsed : 0))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
export default function OnlineGame() {
  const [arena, setArena] = useState("");
  const [lastRevision, setLastRevision] = useState<number>();
  const [session, setSession] = useState<RoomSession | null>(null),
    [room, setRoom] = useState<RoomView | null>(null),
    [code, setCode] = useState(""),
    [ready, setReady] = useState(false),
    [connected, setConnected] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [selected, setSelected] = useState<number | null>(null),
    [promotion, setPromotion] = useState<Move[]>([]),
    [rotated, setFlipped] = useState(false),
    [cursor, setCursor] = useState<number | null>(null);
  const [realtime, setRealtime] = useState(false),
    [control, setControl] = useState<TimeControl>("10+5"),
    [match, setMatch] = useState("");
  const refreshRef = useRef<() => void>(() => {}),
    realtimeRef = useRef(false);
  const sessionRef = useRef<RoomSession | null>(null),
    pending = useRef(false),
    epoch = useRef(0);
  useEffect(() => {
    let dispose: (() => void) | undefined;
    const init = () => {
      const url = new URL(window.location.href),
        invited = (url.searchParams.get("room") || "").toUpperCase(),
        ratedId = url.searchParams.get("rated") || "",
        eventId = url.searchParams.get("event") || "",
        boardId = eventId && url.searchParams.get("board"),
        matchId = boardId || ratedId || url.searchParams.get("match") || "";
      setCode(invited);
      if (boardId) setArena(eventId);
      setMatch(matchId);
      if (matchId) {
        const controller = new AbortController();
        let active = true;
        void (async () => {
          try {
            const data = await request(
              boardId
                ? "/api/arena"
                : ratedId
                  ? "/api/chess/matchmaking"
                  : "/api/league/invitations",
              boardId
                ? { action: "open", event: eventId, board: boardId }
                : { action: "open", id: matchId },
              undefined,
              controller.signal,
            );
            if (!active) return;
            if (!data.token) throw Error("Ключ комнаты недоступен.");
            const next = { code: data.room.code, token: data.token };
            sessionRef.current = next;
            setSession(next);
            setRoom(data.room);
            setConnected(true);
          } catch (e) {
            if (active)
              setNotice(
                e instanceof Error ? e.message : "Не удалось открыть партию",
              );
          } finally {
            if (active) setReady(true);
          }
        })();
        return () => {
          active = false;
          controller.abort();
        };
      }
      try {
        const stored = JSON.parse(
          localStorage.getItem(storage) || "null",
        ) as RoomSession | null;
        if (
          stored &&
          /^[A-F0-9]{10}$/.test(stored.code) &&
          /^[a-f0-9]{64}$/.test(stored.token) &&
          (!invited || invited === stored.code)
        ) {
          sessionRef.current = stored;
          setSession(stored);
        }
      } catch {}
      setReady(true);
    };
    const timer = setTimeout(() => {
      dispose = init();
    }, 0);
    return () => {
      clearTimeout(timer);
      dispose?.();
    };
  }, []);
  useEffect(() => {
    if (!session) return;
    let cancelled = false,
      terminal = false,
      running = false,
      again = false;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    async function poll() {
      if (cancelled || terminal) return;
      clearTimeout(timer);
      if (running) {
        again = true;
        return;
      }
      running = true;
      try {
        const result = await request(
          `${api}?code=${session!.code}`,
          undefined,
          session!.token,
          controller.signal,
        );
        if (cancelled) return;
        setRoom((old) =>
          old?.code === result.room.code &&
          (old.revision > result.room.revision ||
            (old.revision === result.room.revision &&
              (old.clock?.sampledAt ?? 0) >
                (result.room.clock?.sampledAt ?? 0)))
            ? old
            : result.room,
        );
        setConnected(true);
      } catch (e) {
        if (cancelled) return;
        setConnected(false);
        if (e instanceof RequestError && [403, 404].includes(e.status)) {
          setNotice(e.message);
          terminal = true;
        }
      } finally {
        running = false;
        if (!cancelled && !terminal) {
          const delay = again ? 100 : realtimeRef.current ? 3000 : 1000;
          again = false;
          timer = setTimeout(poll, delay);
        }
      }
    }
    refreshRef.current = () => {
      if (!running) {
        clearTimeout(timer);
        timer = setTimeout(poll, 75);
      } else again = true;
    };
    void poll();
    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
      refreshRef.current = () => {};
    };
  }, [session]);
  const topic = room?.realtimeTopic;
  useEffect(() => {
    if (!session || !topic) return;
    return watchRoom(
      topic,
      () => refreshRef.current(),
      (ready) => {
        realtimeRef.current = ready;
        setRealtime(ready);
        if (!ready) refreshRef.current();
      },
    );
  }, [session, topic]);
  const invite = room
    ? `${window.location.origin}/online-game/multiplayer?room=${room.code}`
    : "";
  const flipped = room?.color === "b" ? !rotated : rotated;
  if (lastRevision !== room?.revision) {
    setLastRevision(room?.revision);
    setSelected(null);
    setPromotion([]);
  }
  function clearSession() {
    if (arena) {
      window.location.assign("/arena?event=" + encodeURIComponent(arena));
      return;
    }
    if (match) {
      window.location.assign(
        new URLSearchParams(window.location.search).has("rated")
          ? "/online-game/multiplayer"
          : "/league",
      );
      return;
    }
    epoch.current++;
    sessionRef.current = null;
    pending.current = false;
    setBusy(false);
    setSession(null);
    setRoom(null);
    setFlipped(false);
    setConnected(false);
    setCursor(null);
    setSelected(null);
    setPromotion([]);
    setNotice("");
    try {
      localStorage.removeItem(storage);
    } catch {}
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    window.history.replaceState(null, "", url);
  }
  async function enter(action: "create" | "join") {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice("");
    const id = epoch.current;
    try {
      const data = await request(api, {
        action,
        code: code.trim().toUpperCase(),
        control,
      });
      if (id !== epoch.current) return;
      if (!data.token) throw Error("Сервер не вернул ключ игрока.");
      const next = { code: data.room.code, token: data.token };
      sessionRef.current = next;
      setSession(next);
      setRoom(data.room);
      setConnected(true);
      setCursor(null);
      try {
        localStorage.setItem(storage, JSON.stringify(next));
      } catch {}
      const url = new URL(window.location.href);
      url.searchParams.set("room", next.code);
      window.history.replaceState(null, "", url);
    } catch (e) {
      if (id === epoch.current)
        setNotice(e instanceof Error ? e.message : "Не удалось подключиться.");
    } finally {
      if (id === epoch.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }
  async function action(
    kind: "move" | "resign" | "offer-draw" | "accept-draw" | "decline-draw",
    move?: Move,
  ) {
    const current = sessionRef.current;
    if (!current || !room || pending.current) return;
    const id = epoch.current;
    pending.current = true;
    setBusy(true);
    setNotice("");
    setPromotion([]);
    try {
      const data = await request(
        api,
        {
          action: kind,
          code: current.code,
          revision: room.revision,
          move: move
            ? { from: move.from, to: move.to, promotion: move.promotion }
            : undefined,
        },
        current.token,
      );
      if (id !== epoch.current) return;
      setRoom((old) =>
        old &&
        (old.revision > data.room.revision ||
          (old.revision === data.room.revision &&
            (old.clock?.sampledAt ?? 0) > (data.room.clock?.sampledAt ?? 0)))
          ? old
          : data.room,
      );
      setCursor(null);
      setSelected(null);
      setConnected(true);
    } catch (e) {
      if (id === epoch.current)
        setNotice(e instanceof Error ? e.message : "Не удалось отправить ход.");
    } finally {
      if (id === epoch.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }
  const positions = useMemo(
    () => room?.fens.map((f) => fromFEN(f)) ?? [],
    [room?.fens],
  );
  const lastIndex = positions.length - 1,
    at = cursor === null ? lastIndex : Math.min(cursor, lastIndex),
    p = positions[at],
    latest = positions[lastIndex],
    live = at === lastIndex;
  const state = useMemo(
    () => (latest ? status(latest, positions) : "playing"),
    [latest, positions],
  );
  const ended =
    !!room?.aborted ||
    !!room?.resigned ||
    !!room?.agreedDraw ||
    !!room?.clock?.flagged ||
    !["playing", "check"].includes(state);
  const enabled = Boolean(
    room?.joined &&
    connected &&
    !busy &&
    !ended &&
    live &&
    latest?.turn === room.color &&
    !promotion.length,
  );
  const available = useMemo(
    () => (p && selected !== null && enabled ? legalMoves(p, selected) : []),
    [p, selected, enabled],
  );
  function drop(from: number, to: number) {
    if (!enabled || !p) return;
    const options = legalMoves(p, from).filter((m) => m.to === to);
    if (options.length > 1) setPromotion(options);
    else if (options.length === 1) void action("move", options[0]);
    else setSelected(from);
  }
  function tap(i: number) {
    if (!enabled || !p) return;
    if (selected !== null && available.some((m) => m.to === i)) {
      drop(selected, i);
      return;
    }
    setSelected(p.board[i]?.[0] === p.turn && selected !== i ? i : null);
  }
  function navigate(n: number) {
    setCursor(n >= lastIndex ? null : Math.max(0, n));
    setSelected(null);
    setPromotion([]);
  }
  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(invite);
      setNotice("Ссылка скопирована.");
    } catch {
      setNotice("Скопируйте ссылку вручную из поля ниже.");
    }
  }
  if (!ready) return <div className="panel">Загрузка…</div>;
  if (!session && match)
    return (
      <section className="panel room-lobby">
        <p role="alert">{notice || "Открываем приглашение…"}</p>
        <button className="action" onClick={() => window.location.reload()}>
          Повторить подключение
        </button>
        <button className="action" onClick={clearSession}>
          Вернуться назад
        </button>
      </section>
    );
  if (!session)
    return (
      <>
        <RatingLobby />
        <div className="room-lobby">
          <section className="panel">
            <span className="eyebrow">ИГРА С ДРУГОМ</span>
            <h2 className="text-xl font-semibold mt-2">Создать комнату</h2>
            <p className="muted text-sm my-3">
              Вы играете белыми. Отправьте другу код или ссылку, он подключится
              с любого устройства к этому же серверу.
            </p>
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
              className="action primary"
              disabled={busy}
              onClick={() => void enter("create")}
            >
              Создать комнату
            </button>
          </section>
          <section className="panel">
            <h2 className="text-xl font-semibold mb-3">Присоединиться</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void enter("join");
              }}
            >
              <input
                aria-label="Код комнаты"
                className="field"
                placeholder="Код из 10 символов"
                value={code}
                maxLength={10}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                autoComplete="off"
              />
              <button
                className="action primary"
                disabled={busy || !/^[A-F0-9]{10}$/.test(code.trim())}
              >
                Войти
              </button>
            </form>
          </section>
          {notice && (
            <p role="alert" className="text-sm text-accent">
              {notice}
            </p>
          )}
        </div>
      </>
    );
  if (!room || !p || !latest)
    return (
      <section className="panel room-lobby">
        <p>{notice || "Восстанавливаем соединение с комнатой…"}</p>
        <button className="action" onClick={clearSession}>
          Выйти в лобби
        </button>
      </section>
    );
  const result = room.aborted
    ? "Матч отменён"
    : room.agreedDraw
      ? "Ничья по соглашению"
      : room.clock?.flagged
        ? room.clock.timeoutDraw
          ? "Ничья: у соперника нет матующего материала"
          : `Время истекло · победили ${colorName(room.clock.flagged === "w" ? "b" : "w")}`
        : room.resigned
          ? `${colorName(room.resigned)} сдались · победили ${colorName(room.resigned === "w" ? "b" : "w")}`
          : state === "checkmate"
            ? `Мат · победили ${colorName(latest.turn === "w" ? "b" : "w")}`
            : messages[state];
  return (
    <div className="game-layout">
      <div>
        <section className="panel game-toolbar">
          <div>
            <span className="eyebrow">СЕТЕВАЯ ПАРТИЯ</span>
            <h2>
              {ended
                ? result
                : !room.joined
                  ? "Ожидаем соперника"
                  : latest.turn === room.color
                    ? "Ваш ход"
                    : "Ход соперника"}
            </h2>
            <p className="muted">
              Вы — {colorName(room.color)}
              {!ended && room.joined && state === "check" ? " · Шах!" : ""}
              {!live ? " · Просмотр истории" : ""}
            </p>
          </div>
          <div className="room-status">
            <span className={`room-dot ${connected ? "connected" : ""}`} />
            <span className="muted text-sm">
              {connected
                ? realtime
                  ? "Realtime подключён"
                  : "Сервер на связи"
                : "Переподключение…"}
            </span>
          </div>
        </section>
        {room.clock && (
          <ClockPanel
            key={room.clock.sampledAt}
            clock={room.clock}
            own={room.color}
            joined={room.joined}
          />
        )}
        <p className="muted text-sm mb-3">
          Перетаскивайте фигуры мышью или пальцем. Ходы подтверждаются сервером.
        </p>
        <div className="board-wrap">
          <ChessBoard
            position={p}
            previous={at > 0 ? positions[at - 1] : null}
            flipped={flipped}
            selected={selected}
            available={available}
            enabled={enabled}
            onSelect={setSelected}
            onTap={tap}
            onDrop={drop}
          />
          {promotion.length > 0 && (
            <div
              className="promotion"
              role="dialog"
              aria-label="Превращение пешки"
            >
              <div className="panel">
                <h3>Выберите фигуру</h3>
                <div className="flex gap-2">
                  {promotion.map((m) => (
                    <button
                      className="action"
                      key={m.promotion}
                      disabled={!connected || busy}
                      onClick={() => void action("move", m)}
                    >
                      {labels[m.promotion!]}
                    </button>
                  ))}
                </div>
                <button
                  className="action mt-3"
                  onClick={() => setPromotion([])}
                >
                  Отмена
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          <button
            className="action"
            onClick={() => {
              setFlipped((x) => !x);
              setSelected(null);
            }}
          >
            Перевернуть
          </button>
          <button
            className="action danger"
            disabled={!room.joined || !connected || busy || ended}
            onClick={() => {
              if (window.confirm("Сдаться в этой партии?"))
                void action("resign");
            }}
          >
            Сдаться
          </button>
          <button
            className="action"
            disabled={
              !room.joined || !connected || busy || ended || !!room.drawOffer
            }
            onClick={() => void action("offer-draw")}
          >
            Предложить ничью
          </button>
          {room.drawOffer === room.color && !ended && (
            <span className="muted">Ничья предложена</span>
          )}
          {room.drawOffer && room.drawOffer !== room.color && !ended && (
            <>
              <button
                className="action primary"
                disabled={busy || !connected}
                onClick={() => void action("accept-draw")}
              >
                Принять ничью
              </button>
              <button
                className="action"
                disabled={busy || !connected}
                onClick={() => void action("decline-draw")}
              >
                Отклонить ничью
              </button>
            </>
          )}
          <button
            className="action"
            disabled={busy}
            onClick={() => {
              if (
                match ||
                ended ||
                !room.joined ||
                window.confirm(
                  "Выйти из комнаты? Ключ игрока будет удалён из браузера, вернуться в эту партию не получится.",
                )
              )
                clearSession();
            }}
          >
            {arena ? "К турниру" : "В лобби"}
          </button>
        </div>
        {notice && (
          <p className="muted text-sm mt-3" role="status">
            {notice}
          </p>
        )}
      </div>
      <aside className="space-y-4">
        {arena ? (
          <section className="panel">
            <strong>Турнирная партия</strong>
            <p>
              После завершения результат попадёт в таблицу турнира. Личный
              рейтинг не меняется.
            </p>
            <button className="action primary mt-3" onClick={clearSession}>
              Турнирная таблица
            </button>
          </section>
        ) : room.rated ? (
          <section className="panel">
            <span className="eyebrow">РЕЙТИНГОВАЯ ПАРТИЯ</span>
            <p>
              Результат учитывается после завершения партии (не менее двух
              полуходов).
            </p>
            <a className="action mt-3" href="/passport">
              История и рейтинг
            </a>
          </section>
        ) : room.friendly ? (
          <section className="panel">
            <span className="eyebrow">ТОВАРИЩЕСКАЯ ПАРТИЯ</span>
            <p>Только для двух приглашённых игроков. Рейтинг не меняется.</p>
            <a className="action mt-3" href="/league">
              Вернуться в лигу
            </a>
          </section>
        ) : (
          <section className="panel">
            <span className="eyebrow">КОД КОМНАТЫ</span>
            <div className="room-code my-2">{room.code}</div>
            <p className="muted text-sm mb-3">
              {room.joined
                ? "Оба места заняты."
                : "Отправьте приглашение второму игроку."}
            </p>
            <input
              className="field"
              aria-label="Ссылка приглашения"
              readOnly
              value={invite}
              onFocus={(e) => e.target.select()}
            />
            <button className="action mt-3" onClick={() => void copyInvite()}>
              Копировать приглашение
            </button>
            <p className="muted text-sm mt-3">
              Если вы на разных устройствах, ссылка должна содержать доступный
              обоим адрес сервера, а не localhost.
            </p>
          </section>
        )}
        <section className="panel">
          <div className="flex justify-between items-center">
            <h3>История партии</h3>
            <span className="tag">{room.moves.length} полуходов</span>
          </div>
          <div className="moves-list">
            <button
              className={`move-item ${at === 0 ? "active" : ""}`}
              onClick={() => navigate(0)}
            >
              Начальная позиция
            </button>
            {room.moves.map((m, i) => (
              <button
                key={i}
                className={`move-item ${at === i + 1 ? "active" : ""}`}
                onClick={() => navigate(i + 1)}
              >
                {positions[i].fullmove}
                {positions[i].turn === "w" ? "." : "..."} {m}
              </button>
            ))}
          </div>
          <div className="flex gap-2 mt-3">
            <button
              className="action"
              aria-label="Предыдущий ход"
              disabled={at === 0}
              onClick={() => navigate(at - 1)}
            >
              ←
            </button>
            <button
              className="action"
              aria-label="Следующий ход"
              disabled={live}
              onClick={() => navigate(at + 1)}
            >
              →
            </button>
            <button className="action" onClick={() => navigate(lastIndex)}>
              К концу
            </button>
          </div>
          {!live && (
            <p className="muted text-sm mt-3">
              Позиция после хода {room.moves[at - 1] || "—"}. Вернитесь к концу,
              чтобы играть.
            </p>
          )}
        </section>
        <section className="panel">
          <span className="eyebrow">СЕТЕВОЙ РЕЖИМ</span>
          <p className="muted text-sm mt-2">
            Ходы проверяются на сервере. Подсказки и отмена ходов отключены.
            После обновления страницы место игрока сохраняется в этом браузере.
          </p>
          {room.lastMove && (
            <p className="muted text-sm mt-2">
              Последний ход: {square(room.lastMove.from)} →{" "}
              {square(room.lastMove.to)}
            </p>
          )}
        </section>
      </aside>
    </div>
  );
}
