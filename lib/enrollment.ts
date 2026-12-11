import type {Academy,Student} from './academy';
import {chessRanks} from './registration';
/** Accept an application and create the directory entry in one academy CAS update. */
export function enrollApplication(db:Academy,id:string):Student{
 const a=db.applications.find(x=>x.id===id);if(!a)throw Error('Заявка не найдена');
 if(a.status==='declined')throw Error('Сначала измените статус отклонённой заявки');
 if(a.studentId){const existing=db.students.find(s=>s.id===a.studentId);if(!existing)throw Error('Связанный профиль удалён. Обратитесь к администратору.');a.status='accepted';if(a.selfRegistered)existing.pendingVerification=false;return existing;}
 if(db.students.length>=5000)throw Error('Достигнут лимит учеников');
 const name=a.fullName.trim();if(!name||name.length>120)throw Error('Проверьте имя в заявке');
 // Avoid automatically creating a second profile for the same name. An admin can use the existing entry.
 if(db.students.some(s=>s.name.trim().toLocaleLowerCase('ru-RU')===name.toLocaleLowerCase('ru-RU')))throw Error('Ученик с таким именем уже есть. Проверьте существующий профиль.');
 const trainer=db.trainers.find(t=>t.id===a.trainerId);
 const student:Student={id:`application-${a.id}`,name,group:'Не указана',rating:0,desc:'',rank:chessRanks.find(r=>r===a.rank),trainerId:trainer?.id};
 if(db.students.some(s=>s.id===student.id))throw Error('Конфликт идентификатора ученика');
 db.students.unshift(student);a.studentId=student.id;a.status='accepted';return student;
}
