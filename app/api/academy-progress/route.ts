import {isAdmin,sameOrigin} from '@/lib/auth';
import {readAcademy} from '@/lib/store';
import {getProgress,changeProgress,currentHash,hashAccess,newAccess,validAccess,enterPassport,leavePassport} from '@/lib/progress-store';
import {assess,passportSummary} from '@/lib/progress';
import {demoReport} from '@/lib/demo-plan';
import {paymentState,studentPayments,paymentLink} from '@/lib/manual-payments';
import {studentMembership} from '@/lib/premium-policy';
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
 const member=studentMembership(db,p,hash,Date.now());
 if(!member)return response({admin:false,student:null});
 const {pass,student,allowed}=member;
 const subscription=studentPayments(paymentState(p),student.id,Date.now());
 if(!allowed){subscription.active=false;subscription.expiresAt=null;return response({admin:false,student:null,checkout:{pendingVerification:!!student.pendingVerification},subscription:{...subscription,link:paymentLink(process.env.KASPI_PAYMENT_URL),report:null}});}
 return response({admin:false,student:{id:student.id,name:student.name,group:student.group,rating:student.rating,rank:student.rank,pendingVerification:student.pendingVerification},...passportSummary(pass),competitionStats:studentCompetitionStats(p.competitions??[],student.id),subscription:{...subscription,link:paymentLink(process.env.KASPI_PAYMENT_URL),report:demoReport(pass.assessments)}});
 }catch(e){console.error('Progress read failed',e);return response({error:'Не удалось загрузить данные. Проверьте миграцию Supabase.'},503);}}
export async function POST(req:Request){if(!sameOrigin(req))return response({error:'Недопустимый источник'},403);try{
 const raw=await req.text();if(raw.length>12000)return response({error:'Слишком большой запрос'},413);const b=JSON.parse(raw);
 if(b.action==='logout'){await leavePassport();return response({ok:true});}
 if(b.action==='login'){if(!validAccess(b.code))return response({error:'Неверный код доступа'},401);const [p,db]=await Promise.all([getProgress(),readAcademy()]);const member=studentMembership(db,p,hashAccess(b.code),Date.now());if(!member)return response({error:'Неверный код доступа'},401);await enterPassport(b.code);return member.allowed?response({ok:true}):response({ok:false,paymentRequired:true},202);}
 if(b.action==='demo-start'||b.action==='demo-cancel')return response({error:'Демо-подписка отключена. Оплату подтверждает администратор.'},410);
 if(!await isAdmin())return response({error:'Требуется вход тренера'},403);
 const db=await readAcademy();if(!db.students.some(s=>s.id===b.studentId))throw Error('Ученик не найден');
 if(b.action==='issue'){const code=newAccess();await changeProgress(p=>{const pass=p.passports.find(x=>x.studentId===b.studentId);if(pass)pass.accessHash=hashAccess(code);else p.passports.push({studentId:b.studentId,accessHash:hashAccess(code),assessments:[]});});return response({code});}
 if(b.action==='assess'){await changeProgress(p=>{const pass=p.passports.find(x=>x.studentId===b.studentId);if(!pass)throw Error('Сначала создайте паспорт');assess(pass,b.skill,b.score,b.note??'',new Date().toISOString());});return response({ok:true});}
 return response({error:'Неизвестное действие'},400);
 }catch(e){return response({error:e instanceof Error?e.message:'Не удалось сохранить'},400);}}
