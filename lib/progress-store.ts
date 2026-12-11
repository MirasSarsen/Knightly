import {createHash,randomBytes} from 'node:crypto';
import {cookies} from 'next/headers';
import {cloudEnabled,cloudRead,cloudInsert,cloudCAS} from './cloud-store';
import {initialProgress, type Progress} from './progress';
const table='knightly_progress' as const;
const cookie='academy_passport';
export const hashAccess=(code:string)=>createHash('sha256').update(code).digest('hex');
export const newAccess=()=>randomBytes(16).toString('hex');
export function validAccess(code:unknown):code is string{return typeof code==='string'&&/^[a-f0-9]{32}$/.test(code);}
function ready(){if(!cloudEnabled())throw Error('Для паспортов подключите Supabase.');}
export async function getProgress(){ready();return (await cloudRead<Progress>(table,'main'))?.state??initialProgress();}
export async function changeProgress<T>(fn:(p:Progress)=>T):Promise<T>{
 ready();for(let i=0;i<8;i++){const row=await cloudRead<Progress>(table,'main');const p=row?.state??initialProgress();const result=fn(p);if(row?await cloudCAS(table,'main',row.revision,p):await cloudInsert(table,'main',p))return result;}throw Error('Данные обновляются. Повторите попытку.');
}
export async function currentHash(){const code=(await cookies()).get(cookie)?.value;return validAccess(code)?hashAccess(code):null;}
export async function enterPassport(code:string){(await cookies()).set(cookie,code,{httpOnly:true,sameSite:'strict',secure:process.env.KNIGHTLY_SECURE_COOKIE==='true'||process.env.VERCEL==='1',path:'/',maxAge:30*86400});}
export async function leavePassport(){(await cookies()).delete(cookie);}
