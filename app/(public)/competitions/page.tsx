import CompetitionClient from '@/components/progress/CompetitionClient';
import {membershipPage} from '@/components/payments/MembershipPage';
export const dynamic='force-dynamic';
export default async function Page(){return membershipPage('Внутренние соревнования',()=><CompetitionClient/>);}
