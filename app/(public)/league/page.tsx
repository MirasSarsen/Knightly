import PublicDirectory from '@/components/academy/PublicDirectory';
import {premiumAccess} from '@/lib/premium-access';
import PremiumGate from '@/components/payments/PremiumGate';
export const dynamic='force-dynamic';
export default async function Page(){const status=await premiumAccess();return status.allowed?<PublicDirectory collection="students"/>:<PremiumGate status={status} title="Лига академии"/>;}
