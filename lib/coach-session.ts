import {cookies} from 'next/headers';
import {coachHash,validCoachCode} from './coach-access';
const name='academy_coach';
export async function currentCoachHash(){const code=(await cookies()).get(name)?.value;return validCoachCode(code)?coachHash(code):null;}
export async function enterCoach(code:string){(await cookies()).set(name,code,{httpOnly:true,sameSite:'strict',secure:process.env.KNIGHTLY_SECURE_COOKIE==='true'||process.env.NODE_ENV==='production',path:'/',maxAge:8*3600});}
export async function leaveCoach(){(await cookies()).delete(name);}
