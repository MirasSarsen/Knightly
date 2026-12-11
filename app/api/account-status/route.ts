import {isAdmin} from '@/lib/auth';
import {currentHash,getProgress} from '@/lib/progress-store';
import {currentCoachHash} from '@/lib/coach-session';
import {findCoach} from '@/lib/coach-access';
import {readAcademy} from '@/lib/store';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){
 try{
  const [studentHash,coachHash,admin]=await Promise.all([currentHash(),currentCoachHash(),isAdmin()]);
  if(!studentHash&&!coachHash)return reply({student:null,coach:null,admin});
  const [p,db]=await Promise.all([getProgress(),readAcademy()]);
  const passport=studentHash?p.passports.find(x=>x.accessHash===studentHash):undefined;
  const student=passport?db.students.find(s=>s.id===passport.studentId):undefined;
  const account=findCoach(p,coachHash);
  const coach=account?db.trainers.find(t=>t.id===account.trainerId):undefined;
  return reply({student:student?{name:student.name}:null,coach:coach?{name:coach.name}:null,admin});
 }catch(e){console.error('Account status failed',e);return reply({error:'Не удалось проверить вход'},503);}
}
