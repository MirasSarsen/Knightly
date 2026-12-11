import type {Academy} from './academy';
import type {Progress} from './progress';
import {registrationFields} from './registration';
import {newOrder,paymentState} from './manual-payments';
export function registerStudent(db:Academy,p:Progress,body:Record<string,unknown>,id:string,hash:string,now:Date,withPayment:boolean){
 const fields=registrationFields(body,now);
 const name=fields.fullName.replace(/\s+/g,' ');
 const normalized=name.toLocaleLowerCase('ru-RU');
 const recent=db.applications.filter(a=>a.selfRegistered&&Date.parse(a.createdAt)>now.getTime()-86400000);
 if(recent.length>=50||recent.filter(a=>a.contact===fields.contact).length>=3||db.students.length>=5000||db.applications.length>=5000)throw Error('Лимит регистрации. Обратитесь в академию.');
 if(db.students.some(s=>s.name.trim().replace(/\s+/g,' ').toLocaleLowerCase('ru-RU')===normalized))throw Error('Не удалось создать новый паспорт. Если у вас уже есть профиль, обратитесь в академию.');
 const trainer=db.trainers.find(t=>t.id===fields.trainerId);
 if(fields.trainerId&&!trainer)throw Error('Выбранный тренер недоступен');
 if(db.students.some(s=>s.id===id)||p.passports.some(x=>x.studentId===id||x.accessHash===hash))throw Error('Конфликт регистрации');
 db.students.unshift({id,name,group:'Не указана',rating:0,desc:'',rank:fields.rank,pendingVerification:true});
 db.applications.unshift({id,...fields,fullName:name,trainerName:trainer?.name,studentId:id,selfRegistered:true,createdAt:now.toISOString(),status:'new'});
 p.passports.push({studentId:id,accessHash:hash,assessments:[]});
 if(withPayment)newOrder(paymentState(p),id,`registration-${id}`,now.getTime());
}
