import {createHash,randomBytes} from 'node:crypto';
import type {Progress} from './progress';
export type CoachAccount={trainerId:string;accessHash:string;studentIds:string[]};
export const coachHash=(code:string)=>createHash('sha256').update(code).digest('hex');
export const newCoachCode=()=>randomBytes(24).toString('hex');
export const validCoachCode=(code:unknown):code is string=>typeof code==='string'&&/^[a-f0-9]{48}$/.test(code);
export function issueCoach(p:Progress,trainerId:string,code:string){
 if(!validCoachCode(code))throw Error('Некорректный код');
 const accounts=p.coaches??(p.coaches=[]);const existing=accounts.find(c=>c.trainerId===trainerId);
 if(existing)existing.accessHash=coachHash(code);else accounts.push({trainerId,accessHash:coachHash(code),studentIds:[]});
}
export function revokeCoach(p:Progress,trainerId:string){p.coaches=(p.coaches??[]).filter(c=>c.trainerId!==trainerId);}
export function findCoach(p:Progress,hash:string|null){return hash?(p.coaches??[]).find(c=>c.accessHash===hash):undefined;}
export function assignStudents(p:Progress,trainerId:string,ids:string[],validIds:ReadonlySet<string>){
 const account=p.coaches?.find(c=>c.trainerId===trainerId);if(!account)throw Error('Сначала выдайте тренеру код');
 if(!Array.isArray(ids)||ids.length>500||ids.some(id=>typeof id!=='string'||!validIds.has(id)))throw Error('Выберите существующих учеников');
 account.studentIds=[...new Set(ids)];
}
