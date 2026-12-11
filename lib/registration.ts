/** Academy-approved display labels. Self-reported ranks are not verified certificates. */
export const chessRanks = [
  'Без разряда', 'IV разряд', 'III разряд', 'II разряд', 'I разряд',
  'Кандидат в мастера спорта', 'Мастер', 'Мастер международного класса', 'Гроссмейстер',
] as const;
export type ChessRank = typeof chessRanks[number];
export const registrationErrors = [
  'Проверьте заполнение полей', 'Укажите мобильный телефон в формате +7XXXXXXXXXX',
  'Укажите корректную дату рождения', 'Выберите шахматный разряд из списка',
  'Подтвердите согласие на обработку данных', 'Выбранный тренер недоступен',
] as const;
const invalid = (index:number):never => {throw Error(registrationErrors[index]);};
export function registrationFields(data:Record<string,unknown>, today=new Date()) {
  const fullName=typeof data.fullName==='string'?data.fullName.trim():'';
  if(fullName.length<2||fullName.length>120) invalid(0);
  const contact=typeof data.contact==='string'?data.contact.replace(/[\s()-]/g,''):'';
  if(!/^\+7\d{10}$/.test(contact)) invalid(1);
  const birthDate=typeof data.birthDate==='string'?data.birthDate:'';
  const date=new Date(birthDate+'T00:00:00Z');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==birthDate) invalid(2);
  let years=today.getUTCFullYear()-date.getUTCFullYear();
  if(today.getUTCMonth()<date.getUTCMonth()||(today.getUTCMonth()===date.getUTCMonth()&&today.getUTCDate()<date.getUTCDate())) years--;
  if(years<3||years>120) invalid(2);
  const rank=chessRanks.find(r=>r===data.rank);
  if(!rank) throw Error(registrationErrors[3]);
  if(data.consent!==true) invalid(4);
  const trainerId=data.trainerId??'';
  if(typeof trainerId!=='string'||trainerId.length>120) throw Error(registrationErrors[5]);
  return {fullName,contact,birthDate,rank,age:String(years),experience:rank,trainerId,consentAt:today.toISOString()};
}
