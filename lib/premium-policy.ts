import type {Academy} from './academy';
import type {Progress} from './progress';
import {findCoach} from './coach-access';
import {paidUntil,paymentState} from './manual-payments';
export type PremiumStatus={allowed:boolean;role:'guest'|'student'|'coach'|'admin';expiresAt:number|null;price:number|null;pending:boolean;unavailable?:boolean};
// A valid passport credential can identify a checkout without granting membership.
export function studentMembership(db:Academy,p:Progress,hash:string|null,now:number){
 const pass=hash?p.passports.find(x=>x.accessHash===hash):undefined;
 const student=pass?db.students.find(s=>s.id===pass.studentId):undefined;
 if(!pass||!student)return null;
 const expiresAt=student.pendingVerification?null:paidUntil(paymentState(p),student.id,now);
 return {pass,student,expiresAt,allowed:expiresAt!==null};
}
export function decidePremium(db:Academy,p:Progress,studentHash:string|null,coachHash:string|null,admin:boolean,now:number):PremiumStatus{
 const price=paymentState(p).price;
 if(admin)return {allowed:true,role:'admin',expiresAt:null,price,pending:false};
 const coach=findCoach(p,coachHash);
 if(coach&&db.trainers.some(t=>t.id===coach.trainerId))return {allowed:true,role:'coach',expiresAt:null,price,pending:false};
 const membership=studentMembership(db,p,studentHash,now);
 if(!membership)return {allowed:false,role:'guest',expiresAt:null,price,pending:false};
 return {allowed:membership.allowed,role:'student',expiresAt:membership.expiresAt,price,pending:!!membership.student.pendingVerification};
}
