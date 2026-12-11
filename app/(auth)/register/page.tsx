import {readAcademy} from '@/lib/store';
import {getProgress} from '@/lib/progress-store';
import {paymentState} from '@/lib/manual-payments';
import RegistrationForm from '@/components/academy/RegistrationForm';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{trainer?:string}>}){
 const {trainer}=await searchParams;
 const db=await readAcademy();
 const trainers=db.trainers.map(({id,name})=>({id,name}));
 let price:number|null=null;
 try{price=paymentState(await getProgress()).price;}catch{/* Do not quote an unverified price when storage is unavailable. */}
 return <RegistrationForm trainers={trainers} initialTrainer={trainers.some(t=>t.id===trainer)?trainer??'':''} price={price} selfRegistration={process.env.ACADEMY_SELF_REGISTRATION==='true'}/>;
}
