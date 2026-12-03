import type {Assessment} from './progress';
export const demoPrice=1990;
export const demoDays=30;
export type DemoPlan={startedAt:number;expiresAt:number};
export function startDemo(now:number):DemoPlan{return {startedAt:now,expiresAt:now+demoDays*86400000};}
export function demoActive(plan:DemoPlan|undefined,now:number){return !!plan&&plan.expiresAt>now;}
export function demoReport(rows:Assessment[]){return Array.from({length:6},(_,skill)=>{const history=rows.filter(r=>r.skill===skill);return {skill,count:history.length,first:history[0]?.score??null,last:history.at(-1)?.score??null,delta:history.length>1?history.at(-1)!.score-history[0].score:null};});}
