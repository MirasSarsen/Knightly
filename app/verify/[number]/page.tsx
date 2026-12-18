import { events } from "@/lib/arena-store";
import { standings } from "@/lib/arena";
import { notFound } from "next/navigation";
import Image from "next/image";
import Actions from "./Actions";
export const dynamic = "force-dynamic";
export const metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
  title: "Проверка сертификата академии",
};
export default async function Page({
  params,
}: {
  params: Promise<{ number: string }>;
}) {
  const { number } = await params;
  if (!/^[a-f0-9]{32}$/.test(number)) notFound();
  const list = await events();
  const a = list.find(
    (a) =>
      a.finished && a.qualifying && a.certs.some((c) => c.number === number),
  );
  const c = a?.certs.find((c) => c.number === number);
  if (!a || !c) notFound();
  if (c.revoked)
    return (
      <main className="shell section-space text-center">
        <h1 className="text-3xl">Сертификат отозван</h1>
        <p className="break-all">№ {number}</p>
      </main>
    );
  const rows = standings(a),
    index = rows.findIndex((p) => p.id === c.player),
    p = rows[index];
  if (!p?.played) notFound();
  return (
    <main className="award">
      <Image
        src="/images/academy-logo.png"
        width={82}
        height={70}
        alt=""
        unoptimized
        className="mx-auto"
      />
      <p className="uppercase tracking-widest font-bold">
        Шахматная академия · Павлодар
      </p>
      <h1>Электронный сертификат</h1>
      <p className="font-bold text-emerald-800">Действителен · № {number}</p>
      <p>Участник квалификационного турнира</p>
      <h2>{p.name}</h2>
      <p className="text-xl">«{a.title}»</p>
      <p>
        {index + 1} место из {rows.length} · {p.points} очк. · Контроль{" "}
        {a.control}
      </p>
      <p>
        Выдан{" "}
        {new Date(c.at).toLocaleDateString("ru-RU", {
          timeZone: "Asia/Almaty",
        })}{" "}
        · Подтверждён тренером академии
      </p>
      <Actions number={number} />
      <small>
        Подтверждает участие и результат. Не является документом о присвоении
        спортивного разряда.
      </small>
    </main>
  );
}
