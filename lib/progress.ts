import type {CoachAccount} from './coach-access';
import type {Payments} from './manual-payments';
import type {DemoPlan} from './demo-plan';
import type {Competition} from './competition';
export const skills = ['Тактика','Дебют','Эндшпиль','Стратегия','Защита','Расчёт вариантов'] as const;
export type Assessment = { skill: number; score: number; note: string; at: string };
export type Passport = { studentId: string; accessHash: string; assessments: Assessment[]; demoPlan?: DemoPlan };
export type Progress = { passports: Passport[]; competitions?: Competition[]; payments?: Payments; coaches?: CoachAccount[] };
export const initialProgress = (): Progress => ({passports: []});
export function text(value: unknown, max: number, optional = false): string {
  if (typeof value !== 'string' || value.trim().length > max || (!optional && !value.trim())) throw Error('Проверьте заполнение полей');
  return value.trim();
}
export function assess(p: Passport, skill: unknown, score: unknown, note: unknown, at: string) {
  if (typeof skill !== 'number' || !Number.isInteger(skill) || skill < 0 || skill >= skills.length || typeof score !== 'number' || !Number.isInteger(score) || score < 0 || score > 100) throw Error('Оценка должна быть от 0 до 100');
  if (p.assessments.length >= 1000) throw Error('Достигнут лимит оценок');
  p.assessments.push({skill,score,note:text(note,500,true),at});
}
export function passportSummary(p: Passport) {
  const ratings = skills.map((name,skill) => ({name,score:[...p.assessments].reverse().find(a=>a.skill===skill)?.score??null}));
  const badges = [
    {name:'Первые шаги',description:'Первая оценка тренера',earned:p.assessments.length>0},
    {name:'Шесть направлений',description:'Пройдена диагностика всех навыков',earned:ratings.every(r=>r.score!==null)},
    {name:'Мастерская тактики',description:'Тактика оценена не ниже 80',earned:p.assessments.some(a=>a.skill===0&&a.score>=80)},
    {name:'Школа окончаний',description:'Эндшпиль оценён не ниже 80',earned:p.assessments.some(a=>a.skill===2&&a.score>=80)},
    {name:'Личный рекорд',description:'Улучшение оценки одного навыка на 15 баллов',earned:skills.some((_,i)=>{const rows=p.assessments.filter(a=>a.skill===i);return rows.some((a,j)=>rows.slice(0,j).some(b=>a.score-b.score>=15));})},
  ];
  return {ratings,badges,history:p.assessments.slice(-20).reverse()};
}
