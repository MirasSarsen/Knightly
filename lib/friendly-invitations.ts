import type {Academy} from './academy';
import type {Progress} from './progress';
import {canChat,member,shortName,type Social} from './league';
import {isTimeControl,isColorChoice,type TimeControl} from './time-control';
export type Invitation={id:string;from:string;to:string;white:string;black:string;control:TimeControl;code:string;at:number;expiresAt:number;status:'pending'|'accepted'|'declined'|'cancelled';acceptedAt?:number;rated?:boolean};
const ttl=10*60*1000,resumeTtl=7*86400000;
export function invitations(s:Social){return s.invitations??(s.invitations=[]);}
export function createInvitation(db:Academy,p:Progress,s:Social,me:string,peer:string,control:unknown,color:unknown,id:string,code:string,randomWhite:boolean,now:number){
 if(!canChat(db,p,s,me,peer,now))throw Error('Приглашение этому шахматисту недоступно');
 if(!isTimeControl(control)||!isColorChoice(color))throw Error('Выберите контроль времени и цвет');
 const all=invitations(s);s.invitations=all.filter(i=>i.at>now-resumeTtl);
 const rows=s.invitations;
 if(rows.some(i=>i.status==='pending'&&i.expiresAt>now&&((i.from===me&&i.to===peer)||(i.from===peer&&i.to===me))))throw Error('Приглашение уже ожидает ответа');
 if(rows.filter(i=>i.from===me&&i.at>now-60000).length>=3||rows.filter(i=>i.from===me&&i.at>now-86400000).length>=30||rows.length>=5000)throw Error('Слишком много приглашений. Попробуйте позже.');
 const white=color==='white'||(color==='random'&&randomWhite)?me:peer;
 const i:Invitation={id,from:me,to:peer,white,black:white===me?peer:me,control,code,at:now,expiresAt:now+ttl,status:'pending'};rows.push(i);return i;
}
export function respondInvitation(db:Academy,p:Progress,s:Social,me:string,id:unknown,action:string,now:number){
 const i=invitations(s).find(i=>i.id===id&&(i.from===me||i.to===me));if(!i)throw Error('Приглашение не найдено');
 if(action==='accept'&&i.to===me&&i.status==='accepted')return i;
 if(i.status!=='pending'||i.expiresAt<=now)throw Error('Приглашение уже закрыто');
 if(action==='accept'&&i.to===me){if(!canChat(db,p,s,i.from,i.to,now))throw Error('Приглашение больше недоступно');i.status='accepted';i.acceptedAt=now;}
 else if(action==='decline'&&i.to===me)i.status='declined';else if(action==='cancel'&&i.from===me)i.status='cancelled';else throw Error('Действие недоступно');return i;
}
export function acceptedInvitation(db:Academy,p:Progress,s:Social,me:string,id:unknown,now:number){const i=invitations(s).find(i=>i.id===id&&i.status==='accepted'&&(i.from===me||i.to===me));if(!i||!i.acceptedAt||now-i.acceptedAt>=resumeTtl||!canChat(db,p,s,i.from,i.to,now))throw Error('Партия недоступна');return i;}
export function invitationViews(db:Academy,p:Progress,s:Social,me:string,now:number){return invitations(s).filter(i=>(i.from===me||i.to===me)&&((i.status==='pending'&&i.expiresAt>now)||(i.status==='accepted'&&!!i.acceptedAt&&i.acceptedAt>now-resumeTtl))).flatMap(i=>{const peer=i.from===me?i.to:i.from,other=member(db,p,peer,now);if(!other||!canChat(db,p,s,me,peer,now))return [];return [{id:i.id,peer,name:shortName(other),incoming:i.to===me,control:i.control,color:i.white===me?'w' as const:'b' as const,status:i.status,at:i.at,expiresAt:i.expiresAt}];}).sort((a,b)=>b.at-a.at);}
export type InvitationView=ReturnType<typeof invitationViews>[number];
