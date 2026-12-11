import {isAdmin,sameOrigin} from '@/lib/auth';
import {readAcademy} from '@/lib/store';
import {changeProgress,getProgress} from '@/lib/progress-store';
import {assignStudents,coachHash,findCoach,issueCoach,newCoachCode,revokeCoach,validCoachCode} from '@/lib/coach-access';
import {currentCoachHash,enterCoach,leaveCoach} from '@/lib/coach-session';
import {assess,passportSummary} from '@/lib/progress';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(req:Request){try{
 if(new URL(req.url).searchParams.get('role')==='admin'){
  if(!await isAdmin())return reply({error:'Требуется администратор'},403);
  const db=await readAcademy(),p=await getProgress();
  return reply({trainers:db.trainers.map(t=>{const a=p.coaches?.find(c=>c.trainerId===t.id);return {id:t.id,name:t.name,enabled:!!a,studentIds:a?.studentIds??[]};}),students:db.students.map(({id,name,group})=>({id,name,group}))});
 }
 const hash=await currentCoachHash();if(!hash)return reply({coach:null});
 const p=await getProgress(),db=await readAcademy(),account=findCoach(p,hash),coach=db.trainers.find(t=>t.id===account?.trainerId);
 if(!account||!coach)return reply({coach:null});
 return reply({coach:{id:coach.id,name:coach.name},students:db.students.filter(s=>account.studentIds.includes(s.id)).map(s=>{const pass=p.passports.find(x=>x.studentId===s.id);return {id:s.id,name:s.name,group:s.group,hasPassport:!!pass,summary:pass?passportSummary(pass):null};})});
 }catch(e){console.error('Coach read failed',e);return reply({error:'Не удалось загрузить кабинет тренера'},503);}}
export async function POST(req:Request){if(!sameOrigin(req))return reply({error:'Недопустимый источник'},403);try{
 const raw=await req.text();if(raw.length>40000)return reply({error:'Слишком большой запрос'},413);const b=JSON.parse(raw);if(!b||typeof b!=='object'||Array.isArray(b))return reply({error:'Некорректный запрос'},400);
 if(b.action==='logout'){await leaveCoach();return reply({ok:true});}
 if(b.action==='login'){
  if(!validCoachCode(b.code))return reply({error:'Неверный код тренера'},401);
  const p=await getProgress(),db=await readAcademy(),account=findCoach(p,coachHash(b.code));
  if(!account||!db.trainers.some(t=>t.id===account.trainerId))return reply({error:'Неверный код тренера'},401);
  await enterCoach(b.code);return reply({ok:true});
 }
 if(b.action==='assess'){
  const hash=await currentCoachHash();if(!hash)return reply({error:'Требуется вход тренера'},401);
  const db=await readAcademy();await changeProgress(p=>{const account=findCoach(p,hash);if(!account||!db.trainers.some(t=>t.id===account.trainerId)||!account.studentIds.includes(b.studentId)||!db.students.some(s=>s.id===b.studentId))throw Error('Ученик не закреплён за вами');const pass=p.passports.find(x=>x.studentId===b.studentId);if(!pass)throw Error('Паспорт ещё не создан администратором');assess(pass,b.skill,b.score,b.note??'',new Date().toISOString());});return reply({ok:true});
 }
 if(!await isAdmin())return reply({error:'Требуется администратор'},403);
 if(!['issue','revoke','assign'].includes(b.action))return reply({error:'Неизвестное действие'},400);
 const db=await readAcademy();if(!db.trainers.some(t=>t.id===b.trainerId))throw Error('Тренер не найден');
 const code=b.action==='issue'?newCoachCode():null;
 await changeProgress(p=>{if(code)issueCoach(p,b.trainerId,code);else if(b.action==='revoke')revokeCoach(p,b.trainerId);else assignStudents(p,b.trainerId,b.studentIds,new Set(db.students.map(s=>s.id)));});
 return reply(code?{ok:true,code}:{ok:true});
 }catch(e){return reply({error:e instanceof Error?e.message:'Не удалось сохранить'},400);}}
