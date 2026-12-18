import { membershipPage } from "@/components/payments/MembershipPage";
import ArenaClient from "@/components/academy/ArenaClient";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ event?: string; mine?: string }>;
}) {
  const query = await searchParams;
  const id = typeof query.event === "string" ? query.event : "",
    mine = query.mine === "1";
  return membershipPage("Онлайн-турниры", () => (
    <ArenaClient key={id + String(mine)} id={id} mine={mine} />
  ));
}
