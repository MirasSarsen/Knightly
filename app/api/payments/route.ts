import {randomUUID} from 'node:crypto';
import {isAdmin,sameOrigin} from '@/lib/auth';
import {readAcademy} from '@/lib/store';
import {changeProgress,currentHash,getProgress} from '@/lib/progress-store';
import {paymentState,paymentLink,newOrder,submitPayment,cancelOrder,approvePayment,rejectPayment,setPrice,paidUntil,changeAccess} from '@/lib/manual-payments';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const response=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){if(!await isAdmin())return response({error:'Требуется вход администратора'},403);try{const db=await readAcademy(),progress=await getProgress(),p=paymentState(progress);return response({price:p.price,configured:!!paymentLink(process.env.KASPI_PAYMENT_URL),accessEvents:(p.accessEvents??[]).slice().reverse(),orders:p.orders.slice().reverse().map(o=>({...o,name:db.students.find(s=>s.id===o.studentId)?.name??'Удалённый ученик'})),students:db.students.map(s=>({id:s.id,name:s.name,group:s.group,verified:!s.pendingVerification,hasPassport:!!progress.passports.find(x=>x.studentId===s.id),expiresAt:paidUntil(p,s.id,Date.now()),expired:!!(Object.hasOwn(p.access,s.id)&&p.access[s.id].expiresAt<=Date.now())}))});}catch(e){console.error('Payments read failed',e);return response({error:'Не удалось загрузить платежи'},503);}}
export async function POST(req:Request){if(!sameOrigin(req))return response({error:'Недопустимый источник'},403);try{
 const raw=await req.text();if(raw.length>4000)return response({error:'Слишком большой запрос'},413);const b=JSON.parse(raw);if(!b||typeof b!=='object')return response({error:'Некорректный запрос'},400);
 const now=Date.now();
 if(['create','submit','cancel'].includes(b.action)){
  const hash=await currentHash();if(!hash)return response({error:'Войдите в паспорт ученика'},401);
  if(b.action==='create'&&!paymentLink(process.env.KASPI_PAYMENT_URL))return response({error:'Оплата пока не настроена'},503);
  const db=await readAcademy();const id=randomUUID();
  await changeProgress(state=>{const pass=state.passports.find(x=>x.accessHash===hash);if(!pass||!db.students.some(s=>s.id===pass.studentId))throw Error('Паспорт недоступен');const p=paymentState(state);if(b.action==='create')newOrder(p,pass.studentId,id,now);else if(b.action==='submit')submitPayment(p,pass.studentId,b.id,b.reference,now);else cancelOrder(p,pass.studentId,b.id,now);});return response({ok:true});
 }
 if(!await isAdmin())return response({error:'Требуется вход администратора'},403);
 if(!['approve','reject','price','grant','revoke'].includes(b.action))return response({error:'Неизвестное действие'},400);
 const db=await readAcademy();await changeProgress(state=>{const p=paymentState(state);if(b.action==='price')setPrice(p,b.price);else if(b.action==='grant'||b.action==='revoke'){const student=db.students.find(s=>s.id===b.studentId);if(!student||!state.passports.some(x=>x.studentId===student.id))throw Error('Паспорт ученика недоступен');if(student.pendingVerification&&b.action!=='revoke')throw Error('Сначала подтвердите профиль ученика');changeAccess(p,student.id,b.action,b.days,b.reason,now);}else if(b.action==='reject')rejectPayment(p,b.id,b.reason,now);else{const order=p.orders.find(o=>o.id===b.id);if(!order||!db.students.some(s=>s.id===order.studentId)||!state.passports.some(x=>x.studentId===order.studentId))throw Error('Паспорт ученика недоступен');if(db.students.find(s=>s.id===order.studentId)?.pendingVerification)throw Error('Сначала подтвердите профиль ученика в разделе Заявки');approvePayment(p,b.id,b.reference,b.amount,now);}});return response({ok:true});
 }catch(e){return response({error:e instanceof Error?e.message:'Не удалось сохранить'},400);}}
