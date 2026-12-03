import {text} from './progress';
export type Result='white'|'black'|'draw';
export type Player={id:string;name:string;group:string};
export type Match={id:string;round:number;white:string;black:string;result:Result|null};
export type Competition={id:string;title:string;kind:'round-robin'|'duel';players:Player[];matches:Match[];createdAt:string};
export function makeCompetition(id:string,title:unknown,kind:unknown,players:Player[],at:string):Competition{
 if(kind!=='round-robin'&&kind!=='duel')throw Error('Неизвестный формат');
 if(players.length<2||players.length>32||new Set(players.map(p=>p.id)).size!==players.length)throw Error('Выберите от 2 до 32 разных участников');
 const matches:Match[]=[];
 const add=(round:number,white:string,black:string)=>matches.push({id:`${round}-${matches.length+1}`,round,white,black,result:null});
 if(kind==='round-robin'){
  const ring:(Player|null)[]=[...players];if(ring.length%2)ring.push(null);
  for(let r=0;r<ring.length-1;r++){
   for(let i=0;i<ring.length/2;i++){const a=ring[i],b=ring[ring.length-1-i];if(a&&b){const reverse=(i===0?r:i)%2===1;add(r+1,reverse?b.id:a.id,reverse?a.id:b.id);}}
   ring.splice(1,0,ring.pop()!);
  }
 }else{
  const groups=[...new Set(players.map(p=>p.group))];if(groups.length!==2)throw Error('Для дуэли нужны ровно две группы');
  const a=players.filter(p=>p.group===groups[0]),b=players.filter(p=>p.group===groups[1]);if(a.length!==b.length)throw Error('В группах должно быть одинаковое число участников');
  for(let r=0;r<2;r++)for(let i=0;i<a.length;i++)add(r+1,r===0?a[i].id:b[i].id,r===0?b[i].id:a[i].id);
 }
 return {id,title:text(title,120),kind,players,matches,createdAt:at};
}
export function recordResult(event:Competition,matchId:unknown,result:unknown){
 if(result!=='white'&&result!=='black'&&result!=='draw'&&result!==null)throw Error('Неизвестный результат');
 const match=event.matches.find(m=>m.id===matchId);if(!match)throw Error('Партия не найдена');match.result=result;
}
export function standings(event:Competition){
 const rows=event.players.map(p=>({...p,played:0,points:0,wins:0}));
 for(const m of event.matches){if(!m.result)continue;const w=rows.find(p=>p.id===m.white)!,b=rows.find(p=>p.id===m.black)!;w.played++;b.played++;w.points+=m.result==='white'?1:m.result==='draw'?.5:0;b.points+=m.result==='black'?1:m.result==='draw'?.5:0;w.wins+=Number(m.result==='white');b.wins+=Number(m.result==='black');}
 rows.sort((a,b)=>b.points-a.points||b.wins-a.wins||a.name.localeCompare(b.name));
 const groups=[...new Set(rows.map(r=>r.group))].map(group=>({group,points:rows.filter(p=>p.group===group).reduce((sum,p)=>sum+p.points,0)})).sort((a,b)=>b.points-a.points);
 return {rows,groups,finished:event.matches.every(m=>m.result!==null)};
}
export function shortName(name:string){const parts=name.trim().split(/\s+/);return parts[0]+(parts.length>1?' '+parts[1].slice(0,1)+'.':'');}

export function studentCompetitionStats(events:Competition[], studentId:string){
 const matches=events.flatMap(e=>e.matches).filter(m=>m.result!==null&&(m.white===studentId||m.black===studentId));
 const wins=matches.filter(m=>m.result===(m.white===studentId?'white':'black')).length;
 const draws=matches.filter(m=>m.result==='draw').length;
 return {played:matches.length,wins,draws,losses:matches.length-wins-draws,points:wins+draws/2,events:events.filter(e=>e.matches.some(m=>m.result!==null&&(m.white===studentId||m.black===studentId))).length};
}
