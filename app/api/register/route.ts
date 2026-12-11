import {randomUUID} from 'node:crypto';
import {sameOrigin} from '@/lib/auth';
import {currentHash,getProgress,hashAccess,newAccess,enterPassport} from '@/lib/progress-store';
import {cleanPhoto,createStudent} from '@/lib/profile-store';
import {registrationFields} from '@/lib/registration';
export const runtime='nodejs';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(req:Request){
 if(!sameOrigin(req))return reply({error:'Недопустимый источник'},403);
 if(process.env.ACADEMY_SELF_REGISTRATION!=='true')return reply({error:'Самостоятельная регистрация пока недоступна'},503);
 try{
  const hash=await currentHash();if(hash&&(await getProgress()).passports.some(p=>p.accessHash===hash))return reply({error:'Вы уже вошли в паспорт. Сначала выйдите.'},409);
  const raw=await req.text();if(raw.length>520000)return reply({error:'Слишком большой запрос'},413);
  const body=JSON.parse(raw);if(!body||typeof body!=='object'||Array.isArray(body))return reply({error:'Проверьте заполнение полей'},400);
  registrationFields(body);
  const photo=await cleanPhoto(body.photo),code=newAccess();
  await createStudent(body,randomUUID(),hashAccess(code),photo);
  await enterPassport(code);
  return reply({code,paymentRequired:true},201);
 }catch(e){return reply({error:e instanceof Error?e.message:'Не удалось создать паспорт'},400);}
}
