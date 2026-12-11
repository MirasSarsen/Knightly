import {randomUUID} from 'node:crypto';
import {isAdmin,sameOrigin} from '@/lib/auth';
import {readAcademy} from '@/lib/store';
import {getProgress,changeProgress,currentHash} from '@/lib/progress-store';
import {makeCompetition,recordResult,shortName} from '@/lib/competition';
export const dynamic='force-dynamic';
const response=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){try{const admin=await isAdmin(), db=await readAcademy(), p=await getProgress();const hash=await currentHash();const me=p.passports.find(x=>hash&&x.accessHash===hash);if(!admin&&(!me||!db.students.some(s=>s.id===me.studentId&&!s.pendingVerification)))return response({error:'Войдите в свой шахматный паспорт'},401);const events=(p.competitions??[]).map(e=>admin?e:{...e,players:e.players.map(x=>({...x,name:shortName(x.name)}))});return response({admin,events,...(admin?{students:db.students}:{})});}catch(e){console.error('Competition read failed',e);return response({error:'Не удалось загрузить соревнования'},503);}}
export async function POST(req:Request){if(!sameOrigin(req)||!await isAdmin())return response({error:'Требуется вход тренера'},403);try{const raw=await req.text();if(raw.length>12000)return response({error:'Слишком большой запрос'},413);const b=JSON.parse(raw);
 if(b.action==='create'){const db=await readAcademy();if(!Array.isArray(b.ids)||b.ids.length<2||b.ids.length>32||b.ids.some((id:unknown)=>typeof id!=='string'||!db.students.some(s=>s.id===id&&!s.pendingVerification)))throw Error('Выберите участников из списка учеников');const ids:string[]=b.ids;const players=ids.map(id=>{const s=db.students.find(s=>s.id===id)!;return {id:s.id,name:s.name,group:s.group};});const event=makeCompetition(randomUUID(),b.title,b.kind,players,new Date().toISOString());await changeProgress(p=>{const events=p.competitions??(p.competitions=[]);if(events.length>=100)throw Error('Достигнут лимит соревнований');events.unshift(event);});return response({id:event.id});}
 if(b.action==='result'){await changeProgress(p=>{const event=p.competitions?.find(x=>x.id===b.eventId);if(!event)throw Error('Соревнование не найдено');recordResult(event,b.matchId,b.result);});return response({ok:true});}
 return response({error:'Неизвестное действие'},400);
 }catch(e){return response({error:e instanceof Error?e.message:'Не удалось сохранить'},400);}}
