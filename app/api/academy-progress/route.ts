import {isAdmin,sameOrigin} from '@/lib/auth';
import {readAcademy} from '@/lib/store';
import {getProgress,changeProgress,currentHash,hashAccess,newAccess,validAccess,enterPassport,leavePassport} from '@/lib/progress-store';
import {assess,passportSummary} from '@/lib/progress';
import {demoActive,demoReport,startDemo,demoPrice} from '@/lib/demo-plan';
import {studentCompetitionStats} from '@/lib/competition';
export const dynamic='force-dynamic';
const response=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(req:Request){try{
 const coach=new URL(req.url).searchParams.get('role')==='coach';
 if(coach&&!await isAdmin())return response({error:'Требуется вход тренера'},401);
 const hash=coach?null:await currentHash();
 if(!coach&&!hash)return response({admin:false,student:null});
 const db=await readAcademy(), p=await getProgress();
 if(coach)return response({admin:true,students:db.students,passports:p.passports.map(x=>({studentId:x.studentId,...passportSummary(x),competitionStats:studentCompetitionStats(p.competitions??[],x.studentId)}))});
 const pass=p.passports.find(x=>hash&&x.accessHash===hash), student=db.students.find(s=>s.id===pass?.studentId);
 if(!pass||!student)return response({admin:false,student:null});
 const active=demoActive(pass.demoPlan,Date.now());
 return response({admin:false,student:{id:student.id,name:student.name,group:student.group,rating:student.rating},...passportSummary(pass),competitionStats:studentCompetitionStats(p.competitions??[],student.id),demo:{active,price:demoPrice,expiresAt:active?pass.demoPlan!.expiresAt:null,report:active?demoReport(pass.assessments):null}});
 }catch(e){console.error('Progress read failed',e);return response({error:'Не удалось загрузить данные. Проверьте миграцию Supabase.'},503);}}
export async function POST(req:Request){if(!sameOrigin(req))return response({error:'Недопустимый источник'},403);try{
 const raw=await req.text();if(raw.length>12000)return response({error:'Слишком большой запрос'},413);const b=JSON.parse(raw);
 if(b.action==='logout'){await leavePassport();return response({ok:true});}
 if(b.action==='login'){if(!validAccess(b.code))return response({error:'Неверный код доступа'},401);const p=await getProgress();const pass=p.passports.find(x=>x.accessHash===hashAccess(b.code));if(!pass||!(await readAcademy()).students.some(s=>s.id===pass.studentId))return response({error:'Неверный код доступа'},401);await enterPassport(b.code);return response({ok:true});}
 if(b.action==='demo-start'||b.action==='demo-cancel'){const hash=await currentHash();if(!hash)return response({error:'Войдите в паспорт'},401);const db=await readAcademy();await changeProgress(p=>{const pass=p.passports.find(x=>x.accessHash===hash);if(!pass||!db.students.some(s=>s.id===pass.studentId))throw Error('Паспорт недоступен');if(b.action==='demo-cancel')delete pass.demoPlan;else if(!demoActive(pass.demoPlan,Date.now()))pass.demoPlan=startDemo(Date.now());});return response({ok:true});}
 if(!await isAdmin())return response({error:'Требуется вход тренера'},403);
 const db=await readAcademy();if(!db.students.some(s=>s.id===b.studentId))throw Error('Ученик не найден');
 if(b.action==='issue'){const code=newAccess();await changeProgress(p=>{const pass=p.passports.find(x=>x.studentId===b.studentId);if(pass)pass.accessHash=hashAccess(code);else p.passports.push({studentId:b.studentId,accessHash:hashAccess(code),assessments:[]});});return response({code});}
 if(b.action==='assess'){await changeProgress(p=>{const pass=p.passports.find(x=>x.studentId===b.studentId);if(!pass)throw Error('Сначала создайте паспорт');assess(pass,b.skill,b.score,b.note??'',new Date().toISOString());});return response({ok:true});}
 return response({error:'Неизвестное действие'},400);
 }catch(e){return response({error:e instanceof Error?e.message:'Не удалось сохранить'},400);}}
