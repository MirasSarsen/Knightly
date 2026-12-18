import Link from "next/link";
import Image from "next/image";
import { mainNavigation } from "@/lib/main-navigation";
import { premiumAccess } from "@/lib/premium-access";
import MembershipContent from "@/components/payments/MembershipContent";
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const status = await premiumAccess();
  const student = status.role === "student";
  const profile = student
    ? { href: "/passport", label: "Мой паспорт" }
    : status.role === "coach"
      ? { href: "/coach", label: "Кабинет тренера" }
      : { href: "/dashboard", label: "Админка" };
  const hero = (
    <section className="academy-welcome pavilion">
      <Image
        src="/images/knight-hero.png"
        alt=""
        width={460}
        height={460}
        sizes="(max-width: 680px) 220px, 460px"
        priority
      />
      <div className="pavilion-copy">
        <span className="eyebrow">ПАВЛОДАР · ШАХМАТЫ</span>
        <h1>Шахматная академия</h1>
        {status.allowed ? (
          <>
            <p>
              {student && status.expiresAt
                ? "Доступ до " +
                  new Date(status.expiresAt).toLocaleDateString("ru-RU", {
                    timeZone: "Asia/Almaty",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : "Добро пожаловать в академию!"}
            </p>
            <div className="academy-home-actions">
              <Link
                href={profile.href}
                className="action primary"
                prefetch={false}
              >
                {profile.label}
              </Link>
              {student && (
                <Link
                  href="/online-game/multiplayer"
                  className="action"
                  prefetch={false}
                >
                  Играть по сети
                </Link>
              )}
            </div>
          </>
        ) : (
          <>
            <p>
              {status.unavailable
                ? "Не удалось проверить доступ. Попробуйте ещё раз."
                : status.pending
                  ? "Академия проверяет данные паспорта. Статус заявки можно посмотреть в профиле."
                  : student
                    ? "Продлите подписку, чтобы вернуться к занятиям и партиям."
                    : "Тренируйтесь, играйте с соперниками из лиги и следите за своим рейтингом."}
            </p>
            {!status.unavailable && status.price !== null && (
              <p>
                <strong>{status.price.toLocaleString("ru-RU")} ₸</strong> / 30
                дней
              </p>
            )}
            <div className="academy-home-actions">
              {status.unavailable ? (
                <form action="/" method="get"><button className="action primary">Повторить</button></form>
              ) : student ? (
                <Link
                  className="action primary"
                  href="/passport#subscription"
                  prefetch={false}
                >
                  {status.pending ? "Проверить статус" : "Продлить доступ"}
                </Link>
              ) : (
                <Link className="action primary" href="/register">
                  Регистрация и оплата
                </Link>
              )}
              {!student && (
                <Link className="action" href="/login">
                  Войти
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
  if (!status.allowed)
    return (
      <div className="shell section-space academy-home">
        {hero}
        {!status.unavailable && (
          <section aria-labelledby="steps">
            <h2 id="steps">Как получить доступ</h2>
            <ol className="entry-steps">
              <li>
                <strong>Оформите паспорт</strong>Заполните данные ученика и
                сохраните личный код для входа.
              </li>
              <li>
                <strong>Оплатите через Kaspi</strong>Откройте ссылку в разделе
                оплаты и отправьте платёж на проверку.
              </li>
              <li>
                <strong>Войдите по коду</strong>После подтверждения
                администратором откроются все разделы академии.
              </li>
            </ol>
          </section>
        )}
      </div>
    );
  return (
    <MembershipContent initialStatus={status} title="Шахматная академия">
      <div className="shell section-space academy-home">
        {hero}
        <h2 id="main-menu-heading">Главное меню</h2>
        <nav aria-labelledby="main-menu-heading" className="academy-main-menu">
          {mainNavigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              className="academy-menu-card"
            >
              <span className="academy-menu-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span>
                <strong>{item.title}</strong>
                <small>{item.description}</small>
              </span>
              <span aria-hidden="true" className="academy-menu-arrow">
                ›
              </span>
            </Link>
          ))}
        </nav>
      </div>
    </MembershipContent>
  );
}
