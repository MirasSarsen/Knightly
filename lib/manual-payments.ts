import type {Progress} from './progress';
export const defaultPrice=6000;
export const subscriptionDays=30;
const day=86400000;
export type PaymentStatus='awaiting'|'review'|'approved'|'rejected'|'cancelled';
export type PaymentOrder={id:string;studentId:string;amount:number;createdAt:number;status:PaymentStatus;reference?:string;submittedAt?:number;decidedAt?:number;reason?:string;accessUntil?:number};
export type PaidAccess={expiresAt:number;lastOrderId?:string};
// Legacy trial events are retained for audit; new trial grants are disabled.
export type AccessEvent={studentId:string;kind:"trial"|"grant"|"revoke";at:number;expiresAt:number|null;reason:string};
export type Payments={price:number;orders:PaymentOrder[];access:Record<string,PaidAccess>;accessEvents?:AccessEvent[]};
export function paymentState(p:Progress):Payments{return p.payments??={price:defaultPrice,orders:[],access:{}};}
export function paymentLink(value:string|undefined):string|null{try{const u=new URL(value??'');return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname==='kaspi.kz'||u.hostname.endsWith('.kaspi.kz'))?u.href:null;}catch{return null;}}
export function setPrice(p:Payments,value:unknown){if(typeof value!=='number'||!Number.isSafeInteger(value)||value<100||value>1000000)throw Error('Цена должна быть целым числом от 100 до 1 000 000 ₸');p.price=value;}
export function normalizeReference(value:unknown){if(typeof value!=='string'||value.length>100)throw Error('Введите номер операции из чека');const ref=value.trim().toUpperCase().replace(/[\s-]/g,'');if(!/^[A-Z0-9]{4,80}$/.test(ref))throw Error('Номер операции: 4–80 латинских букв или цифр');return ref;}
export function newOrder(p:Payments,studentId:string,id:string,now:number){const open=p.orders.find(o=>o.studentId===studentId&&(o.status==='awaiting'||o.status==='review'));if(open)return open;if(p.orders.filter(o=>o.studentId===studentId&&o.createdAt>now-day).length>=5)throw Error('Лимит заявок за сутки. Обратитесь к администратору.');const o:PaymentOrder={id,studentId,amount:p.price,createdAt:now,status:'awaiting'};p.orders.push(o);return o;}
function own(p:Payments,studentId:string,id:unknown){const o=p.orders.find(x=>x.id===id&&x.studentId===studentId);if(!o)throw Error('Заявка не найдена');return o;}
export function submitPayment(p:Payments,studentId:string,id:unknown,value:unknown,now:number){const o=own(p,studentId,id);if(o.status!=='awaiting')throw Error('Заявка уже отправлена или закрыта');const ref=normalizeReference(value);if(p.orders.some(x=>x.status==='approved'&&x.reference===ref))throw Error('Эта операция уже использована');o.reference=ref;o.status='review';o.submittedAt=now;}
export function cancelOrder(p:Payments,studentId:string,id:unknown,now:number){const o=own(p,studentId,id);if(o.status!=='awaiting')throw Error('Отменить можно только неотправленную заявку');o.status='cancelled';o.decidedAt=now;}
export function approvePayment(p:Payments,id:unknown,verifiedReference:unknown,verifiedAmount:unknown,now:number){const o=p.orders.find(x=>x.id===id);if(!o)throw Error('Заявка не найдена');if(o.status==='approved')return o;if(o.status!=='review')throw Error('Заявка не ожидает проверки');const ref=normalizeReference(verifiedReference);if(ref!==o.reference||verifiedAmount!==o.amount)throw Error('Номер операции или сумма не совпадает с заявкой');if(p.orders.some(x=>x.id!==o.id&&x.status==='approved'&&x.reference===ref))throw Error('Этот платёж уже подтверждён для другой заявки');const old=Object.hasOwn(p.access,o.studentId)?p.access[o.studentId]:undefined;const expiresAt=Math.max(now,old?.expiresAt??0)+subscriptionDays*day;p.access={...p.access,[o.studentId]:{expiresAt,lastOrderId:o.id}};o.status='approved';o.decidedAt=now;o.accessUntil=expiresAt;return o;}
export function rejectPayment(p:Payments,id:unknown,reason:unknown,now:number){const o=p.orders.find(x=>x.id===id);if(!o||o.status!=='review')throw Error('Заявка не ожидает проверки');if(typeof reason!=='string'||!reason.trim()||reason.trim().length>300)throw Error('Укажите причину (до 300 символов)');o.status='rejected';o.reason=reason.trim();o.decidedAt=now;}
export function paidUntil(p:Payments,studentId:string,now:number){const a=Object.hasOwn(p.access,studentId)?p.access[studentId]:undefined;return a&&a.expiresAt>now?a.expiresAt:null;}
export function studentPayments(p:Payments,studentId:string,now:number){const orders=p.orders.filter(o=>o.studentId===studentId).slice().reverse();const expiresAt=paidUntil(p,studentId,now);return {price:p.price,days:subscriptionDays,active:expiresAt!==null,expiresAt,open:orders.find(o=>o.status==='awaiting'||o.status==='review')??null,history:orders.slice(0,20)};}

export function changeAccess(p:Payments,studentId:string,kind:'grant'|'revoke',days:unknown,reason:unknown,now:number){
 if(typeof reason!=='string'||!reason.trim()||reason.trim().length>300)throw Error('Укажите причину (до 300 символов)');
 const events=p.accessEvents??(p.accessEvents=[]);
 const current=paidUntil(p,studentId,now);
 let expiresAt:number|null=null;
 if(kind==='grant'){
  if(typeof days!=='number'||!Number.isInteger(days)||days<1||days>365)throw Error('Выберите срок от 1 до 365 дней');
  expiresAt=Math.max(now,current??0)+days*day;
 }else if(kind==='revoke'){
  if(current===null)throw Error('Нет действующего доступа');
 }else throw Error('Неизвестное действие');
 if(expiresAt===null)delete p.access[studentId];else p.access={...p.access,[studentId]:{...(Object.hasOwn(p.access,studentId)?p.access[studentId]:{}),expiresAt}};
 events.push({studentId,kind,at:now,expiresAt,reason:reason.trim()});
 return expiresAt;
}
