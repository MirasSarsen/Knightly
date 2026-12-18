import Workouts from "@/components/workouts/Workouts";
import Link from "next/link";
import { configured, isAdmin } from "@/lib/auth";
import { readAcademy } from "@/lib/store";
import { getProgress } from "@/lib/progress-store";
import { collections } from "@/lib/academy";
import Dashboard from "@/components/academy/Dashboard";
import AdminLogin from "@/components/academy/AdminLogin";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ section?: string }>;
}) {
  if (!(await isAdmin())) return <AdminLogin configured={configured()} />;
  const { section } = await searchParams;
  if (section === "tasks")
    return (
      <main className="shell section-space">
        <Link prefetch={false} className="action" href="/dashboard">
          ← Главное меню
        </Link>
        <Workouts admin />
      </main>
    );
  const tab =
    [...collections, "applications" as const].find(
      (t) => t === (section === "oldTasks" ? "tasks" : section),
    ) ?? "overview";
  const [db, reviews] = await Promise.all([
    readAcademy(),
    tab === "overview"
      ? getProgress()
          .then(
            (p) =>
              p.payments?.orders.filter((o) => o.status === "review").length ??
              0,
          )
          .catch(() => null)
      : null,
  ]);
  return (
    <Dashboard key={tab} initial={db} initialTab={tab} reviews={reviews} />
  );
}
