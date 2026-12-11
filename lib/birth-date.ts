import type {Academy} from './academy';
export function ageAt(value:unknown,now:number):number|null{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const birth=new Date(value+'T00:00:00Z'),today=new Date(now);
 if(!Number.isFinite(birth.getTime())||!Number.isFinite(now)||birth.toISOString().slice(0,10)!==value)return null;
 let age=today.getUTCFullYear()-birth.getUTCFullYear();if(today.toISOString().slice(5,10)<birth.toISOString().slice(5,10))age--;
 return age>=3&&age<=120?age:null;
}
/** Only called by the authenticated administrator route. Never trusts self-reported age for free chat. */
export function verifyBirthDate(db:Academy,id:string,date:unknown,teenChatAllowed:unknown,now:number){
 if(!db.students.some(s=>s.id===id))throw Error('Ученик не найден');
 if(typeof date!=='string')throw Error('Укажите корректную дату рождения');
 const age=ageAt(date,now);if(age===null)throw Error('Укажите корректную дату рождения');
 if(typeof teenChatAllowed!=='boolean')throw Error('Некорректное согласие');
 if(teenChatAllowed&&(age<13||age>=18))throw Error('Согласие на чат применяется только для подростков 13–17 лет');
 (db.verifiedBirthDates??={})[id]={date,verifiedAt:new Date(now).toISOString(),teenChatAllowed};
 for(const a of db.applications)if(a.studentId===id){a.birthDate=date;a.age=String(age);}
}
