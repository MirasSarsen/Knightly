import PublicDirectory from '@/components/academy/PublicDirectory';
import {membershipPage} from '@/components/payments/MembershipPage';
export const dynamic='force-dynamic';
export default async function Page(){return membershipPage('Расписание занятий',()=><PublicDirectory collection="schedule"/>);}
