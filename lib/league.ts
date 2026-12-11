import type {Invitation} from './friendly-invitations';
import type {Academy,Student} from './academy';
import {passportSummary,type Progress} from './progress';
import {paidUntil,paymentState} from './manual-payments';
import {chessRanks} from './registration';
import {ageAt} from './birth-date';
export const phrases=['Привет!','Хочешь сыграть в шахматы?','Давай сыграем блиц.','Давай сыграем рапид.','Давай сыграем позже.','Да, давай!','Спасибо за игру!','Хорошая партия!','Удачи на турнире!','Нет, спасибо.'] as const;
export type Phrase=typeof phrases[number];
export const reportReasons=['Нежелательные сообщения','Спам или повторные приглашения','Другое нарушение правил общения'] as const;
export type Message={id:string;from:string;to:string;phrase:string;at:number;read:boolean};
export type Report={id:string;from:string;against:string;reason:string;at:number;evidence:Message;resolved:boolean};
export type Social={messages:Message[];blocks:{from:string;to:string}[];reports:Report[];suspended:string[];invitations?:Invitation[]};
export const initialSocial=():Social=>({messages:[],blocks:[],reports:[],suspended:[]});
export function member(db:Academy,p:Progress,id:string,now:number){return db.students.find(s=>s.id===id&&!s.pendingVerification&&p.passports.some(x=>x.studentId===id)&&paidUntil(paymentState(p),id,now)!==null);}
export function shortName(s:Student){const parts=s.name.trim().split(/\s+/);return [parts[0],parts[1]?parts[1][0]+'.':''].filter(Boolean).join(' ');}
export function publicPassport(s:Student,p:Progress){const pass=p.passports.find(x=>x.studentId===s.id);return {id:s.id,name:shortName(s),rank:chessRanks.find(r=>r===s.rank)??'Не указан',rating:s.rating,badges:pass?passportSummary(pass).badges.filter(b=>b.earned).map(b=>b.name):[]};}
export type LeagueProfile=ReturnType<typeof publicPassport>;
export function ageBand(db:Academy,id:string,now:number){const verified=db.verifiedBirthDates?.[id];const age=ageAt(verified?.date,now);return age===null?null:age<13?'child':age<18?'teen':'adult';}
export function canChat(db:Academy,p:Progress,s:Social,from:string,to:string,now:number){return from!==to&&!!member(db,p,from,now)&&!!member(db,p,to,now)&&!s.suspended.includes(from)&&!s.suspended.includes(to)&&!s.blocks.some(b=>(b.from===from&&b.to===to)||(b.from===to&&b.to===from));}
export function canFreeText(db:Academy,p:Progress,s:Social,from:string,to:string,now:number){
 if(!canChat(db,p,s,from,to,now))return false;
 const a=ageBand(db,from,now),b=ageBand(db,to,now);
 return (a==='adult'&&b==='adult')||(a==='teen'&&b==='teen'&&db.verifiedBirthDates?.[from]?.teenChatAllowed===true&&db.verifiedBirthDates?.[to]?.teenChatAllowed===true);
}
export function pair(s:Social,a:string,b:string){return s.messages.filter(m=>(m.from===a&&m.to===b)||(m.from===b&&m.to===a));}
export function sendPhrase(db:Academy,p:Progress,s:Social,from:string,to:string,phrase:unknown,id:string,now:number){if(!canChat(db,p,s,from,to,now))throw Error('Общение с этим шахматистом недоступно');if(typeof phrase!=='string')throw Error('Введите сообщение');const text=phrase.trim();if(!text||text.length>500||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text))throw Error('Сообщение должно содержать от 1 до 500 символов');
 if(!phrases.some(x=>x===text)){if(!canFreeText(db,p,s,from,to,now))throw Error('Для этой переписки доступны только готовые фразы');if(/https?:|www\.|\b(?:t\.me|wa\.me)\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[\s()+.-]*){7,}/i.test(text))throw Error('Не отправляйте ссылки и личные контакты');}
 if(s.messages.some(m=>m.id===id))return;if(s.messages.filter(m=>m.from===from&&m.at>now-60000).length>=5||s.messages.filter(m=>m.from===from&&m.at>now-86400000).length>=50)throw Error('Слишком много сообщений. Попробуйте позже.');if(pair(s,from,to).length>=300||s.messages.length>=10000)throw Error('Достигнут лимит сообщений. Обратитесь в академию.');s.messages.push({id,from,to,phrase:text,at:now,read:false});}
export function blockPeer(s:Social,from:string,to:string){if(from===to)throw Error('Некорректный шахматист');if(!s.blocks.some(b=>b.from===from&&b.to===to)){if(s.blocks.length>=10000)throw Error('Обратитесь в академию');s.blocks.push({from,to});}}
export function reportMessage(s:Social,from:string,to:string,messageId:unknown,reason:unknown,id:string,now:number){const m=s.messages.find(x=>x.id===messageId&&x.from===to&&x.to===from);if(!m||!reportReasons.some(x=>x===reason))throw Error('Выберите полученное сообщение и причину');if(s.reports.some(r=>r.from===from&&r.evidence.id===m.id)){blockPeer(s,from,to);return;}if(s.reports.length>=2000)throw Error('Обратитесь к администратору');blockPeer(s,from,to);s.reports.push({id,from,against:to,reason:String(reason),at:now,evidence:{...m},resolved:false});}
export function thread(s:Social,me:string,peer:string){return pair(s,me,peer).slice(-300).map(m=>({id:m.id,mine:m.from===me,phrase:m.phrase,at:m.at,read:m.read}));}
export function inbox(db:Academy,p:Progress,s:Social,me:string,now:number){const ids=new Set(s.messages.filter(m=>m.from===me||m.to===me).map(m=>m.from===me?m.to:m.from));return [...ids].flatMap(id=>{const student=member(db,p,id,now);if(!student)return [];const messages=pair(s,me,id);return [{id,name:shortName(student),unread:messages.filter(m=>m.to===me&&!m.read).length,lastAt:messages.at(-1)?.at??0}];}).sort((a,b)=>b.lastAt-a.lastAt);}
