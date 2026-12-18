"use client";
import { useEffect, useState } from "react";
import type { PaymentOrder, AccessEvent } from "@/lib/manual-payments";
import AccessManagement, { type AccessStudent } from "./AccessManagement";
type Data = {
  price: number;
  configured: boolean;
  orders: (PaymentOrder & { name: string })[];
  students: AccessStudent[];
  accessEvents: AccessEvent[];
};
const names = {
  awaiting: "Не отправлена",
  review: "На проверке",
  approved: "Подтверждена",
  rejected: "Отклонена",
  cancelled: "Отменена",
};
const money = (n: number) => n.toLocaleString("ru-RU") + " ₸";
export default function PaymentAdmin() {
  const [message, setMessage] = useState(""),
    [query, setQuery] = useState("");
  const [data, setData] = useState<Data | null>(null),
    [price, setPrice] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [filter, setFilter] = useState("review"),
    [selected, setSelected] = useState(""),
    [ref, setRef] = useState(""),
    [amount, setAmount] = useState(""),
    [reason, setReason] = useState("");
  async function load() {
    const r = await fetch("/api/payments", { cache: "no-store" });
    const d = await r.json();
    if (!r.ok) throw Error(d.error);
    setData(d);
    setPrice(String(d.price));
  }
  useEffect(() => {
    const timer = setTimeout(
      () => void load().catch((e) => setError(e.message)),
      0,
    );
    return () => clearTimeout(timer);
  }, []);
  async function run(body?: object) {
    setBusy(true);
    setError("");
    setMessage("");
    let saved = false;
    try {
      if (body) {
        const r = await fetch("/api/payments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const d = await r.json();
        if (!r.ok) throw Error(d.error);
        saved = true;
        setSelected("");
        setRef("");
        setAmount("");
        setReason("");
      }
      await load();
      const action = (body as { action?: string } | undefined)?.action;
      setMessage(
        action === "approve"
          ? "Платёж подтверждён. Добавлено 30 дней доступа."
          : action === "reject"
            ? "Заявка отклонена."
            : body
              ? "Изменения сохранены."
              : "Список обновлён.",
      );
    } catch (e) {
      setError(
        saved
          ? "Изменения сохранены. Обновите страницу."
          : e instanceof Error
            ? e.message
            : "Ошибка",
      );
    } finally {
      setBusy(false);
      window.scrollTo(0, 0);
    }
  }
  const order = data?.orders.find(
    (o) => o.id === selected && o.status === "review",
  );
  const student = data?.students.find((s) => s.id === order?.studentId);
  const orders =
    data?.orders.filter(
      (o) =>
        (filter === "all" || o.status === filter) &&
        [o.name, o.reference, o.id]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    ) ?? [];
  function select(id: string) {
    setSelected(id);
    setMessage("");
    setError("");
    setAmount("");
    setRef("");
    setReason("");
    window.scrollTo(0, 0);
  }
  return (
    <main className="shell section-space grid gap-5">
      <h1>{order ? "Сверка платежа" : "Оплата подписок"}</h1>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      {!data && !error && <p>Загружаем список…</p>}
      {data && order ? (
        <section className="panel grid gap-4">
          <div>
            <h2>{order.name}</h2>
            <p>
              {student?.group} ·{" "}
              {new Date(order.createdAt).toLocaleString("ru-RU")}
            </p>
          </div>
          <p>
            Ученик указал сумму <strong>{money(order.amount)}</strong> и номер
            операции <strong>{order.reference}</strong>.
          </p>
          {!student?.verified || !student.hasPassport ? (
            <p className="error">
              Сначала проверьте заявку и паспорт ученика в главном меню.
            </p>
          ) : (
            <form
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  confirm(
                    "В Kaspi Pay получено " +
                      money(Number(amount)) +
                      " за " +
                      order.name +
                      "? Подтвердить платёж и добавить 30 дней?",
                  )
                )
                  void run({
                    action: "approve",
                    id: order.id,
                    reference: ref,
                    amount: Number(amount),
                  });
              }}
            >
              <h2>1. Откройте Kaspi Pay</h2>
              <p>
                Найдите поступление по дате и номеру операции. Скриншота чека
                недостаточно.
              </p>
              <h2>2. Перепишите данные из Kaspi Pay</h2>
              <label>
                Номер операции
                <input
                  className="field"
                  required
                  maxLength={100}
                  value={ref}
                  autoComplete="off"
                  onChange={(e) => setRef(e.target.value)}
                />
              </label>
              <label>
                Полученная сумма в тенге
                <input
                  className="field"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              <button
                className="action primary"
                disabled={busy || !ref.trim() || !amount}
              >
                Подтвердить и добавить 30 дней
              </button>
            </form>
          )}
          <button className="action" disabled={busy} onClick={() => select("")}>
            Вернуться к списку без изменений
          </button>
          <details>
            <summary>Платёж не найден или данные неверны</summary>
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  confirm("Отклонить заявку на оплату за " + order.name + "?")
                )
                  void run({ action: "reject", id: order.id, reason });
              }}
            >
              <label>
                Укажите причину для ученика
                <input
                  className="field"
                  required
                  maxLength={300}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <button className="action danger" disabled={busy}>
                Отклонить заявку
              </button>
            </form>
          </details>
        </section>
      ) : (
        <>
          <button
            className="action w-fit"
            disabled={busy}
            onClick={() => void run()}
          >
            Обновить список
          </button>
          {data && (
            <>
              {!data.configured && (
                <p className="error">
                  Ссылка Kaspi Pay не настроена. Попросите разработчика
                  проверить настройки оплаты.
                </p>
              )}
              <section className="panel grid gap-4">
                <h2>
                  Ждут проверки —{" "}
                  {data.orders.filter((o) => o.status === "review").length}
                </h2>
                <div className="edit-fields">
                  <label>
                    Имя или номер операции
                    <input
                      type="search"
                      className="field"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  <label>
                    Какие платежи показать
                    <select
                      className="field"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    >
                      <option value="all">Вся история</option>
                      {Object.entries(names).map(([v, n]) => (
                        <option key={v} value={v}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {!orders.length && (
                  <p>
                    {filter === "review" && !query
                      ? "Новых платежей для проверки нет."
                      : "Нет совпадений. Измените поиск или выберите всю историю."}
                  </p>
                )}
                {orders.map((o) => (
                  <article className="desk-order" key={o.id}>
                    <div>
                      <strong>
                        {o.name} · {money(o.amount)}
                      </strong>
                      <p>
                        {names[o.status]} ·{" "}
                        {new Date(o.createdAt).toLocaleString("ru-RU")}
                      </p>
                      {o.reference && <p>Операция № {o.reference}</p>}
                      {o.reason && <p>{o.reason}</p>}
                      {o.accessUntil && (
                        <p>
                          Доступ до{" "}
                          {new Date(o.accessUntil).toLocaleString("ru-RU")}
                        </p>
                      )}
                      <details>
                        <summary>Подробности</summary>Заявка {o.id}
                        {o.decidedAt && (
                          <p>
                            Обработана{" "}
                            {new Date(o.decidedAt).toLocaleString("ru-RU")}
                          </p>
                        )}
                      </details>
                    </div>
                    {o.status === "review" && (
                      <button
                        className="action primary"
                        disabled={busy}
                        onClick={() => select(o.id)}
                      >
                        Проверить оплату
                      </button>
                    )}
                  </article>
                ))}
              </section>
              <details className="panel">
                <summary>Действующие подписки и сумма оплат</summary>
                <p>
                  Подтверждено за всё время —{" "}
                  {money(
                    data.orders
                      .filter((o) => o.status === "approved")
                      .reduce((s, o) => s + o.amount, 0),
                  )}
                </p>
                {data.students
                  .filter((s) => s.expiresAt)
                  .map((s) => (
                    <p className="desk-order" key={s.id}>
                      {s.name} · {s.group}
                      <strong>
                        до {new Date(s.expiresAt!).toLocaleDateString("ru-RU")}
                      </strong>
                    </p>
                  ))}
                {!data.students.some((s) => s.expiresAt) && (
                  <p>Нет активных подписок.</p>
                )}
              </details>
              <details className="panel">
                <summary>Выдать или отозвать доступ вручную</summary>
                <AccessManagement
                  students={data.students}
                  events={data.accessEvents ?? []}
                  busy={busy}
                  run={run}
                />
              </details>
              <details className="panel">
                <summary>Изменить цену подписки · {money(data.price)}</summary>
                <p>Новая цена действует только для новых заявок.</p>
                <form
                  className="grid gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (
                      confirm(
                        "Изменить цену для всех новых заявок на " +
                          money(Number(price)) +
                          "?",
                      )
                    )
                      void run({ action: "price", price: Number(price) });
                  }}
                >
                  <label>
                    Цена за 30 дней в тенге
                    <input
                      className="field"
                      type="number"
                      required
                      min={100}
                      max={1000000}
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                    />
                  </label>
                  <button
                    className="action primary"
                    disabled={busy || Number(price) === data.price}
                  >
                    Сохранить цену
                  </button>
                </form>
              </details>
            </>
          )}
        </>
      )}
    </main>
  );
}
