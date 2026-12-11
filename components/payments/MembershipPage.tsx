import type {ReactNode} from 'react';
import {premiumAccess} from '@/lib/premium-access';
import PremiumGate from './PremiumGate';
import MembershipContent from './MembershipContent';

// Do not instantiate the page or read its directory before server authorization.
export async function membershipPage(title:string,render:()=>ReactNode){
 const status=await premiumAccess();
 if(!status.allowed)return <PremiumGate status={status} title={title}/>;
 return <MembershipContent title={title} initialStatus={status}>{render()}</MembershipContent>;
}
