import {randomUUID,randomInt} from 'node:crypto';
import {sameOrigin,isAdmin} from '@/lib/auth';
import {currentHash,getProgress} from '@/lib/progress-store';
import {currentCoachHash} from '@/lib/coach-session';
import {readAcademy} from '@/lib/store';
import {decidePremium,studentMembership} from '@/lib/premium-policy';
import {readSocial,changeSocial} from '@/lib/league-store';
import {createInvitation,respondInvitation,acceptedInvitation,invitationViews} from '@/lib/friendly-invitations';
import {roomCode,viewRoom} from '@/lib/online-room';
import {openFriendlyRoom} from '@/lib/online-store';
export const runtime='nodejs';export const dynamic='force-dynamic';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
async function context(){const [hash,coach,admin,db,p]=await Promise.all([currentHash(),currentCoachHash(),isAdmin(),readAcademy(),getProgress()]);const now=Date.now(),status=decidePremium(db,p,hash,coach,admin,now),student=studentMembership(db,p,hash,now);return {db,p,now,me:status.role==='student'&&student?.allowed?student.student.id:null};}
export async function GET(){try{const {db,p,now,me}=await context();if(!me)return reply({error:'Требуется оплаченный аккаунт ученика'},403);return reply({invitations:invitationViews(db,p,await readSocial(),me,now)});}catch(e){console.error('Invitation read failed',e);return reply({error:'Приглашения временно недоступны'},503);}}
export async function POST(req:Request){if(!sameOrigin(req))return reply({error:'Недопустимый источник'},403);try{const {db,p,now,me}=await context();if(!me)return reply({error:'Требуется оплаченный аккаунт ученика'},403);const raw=await req.text();if(raw.length>2048)return reply({error:'Слишком большой запрос'},413);const b=JSON.parse(raw);if(b?.action==='open'){const i=acceptedInvitation(db,p,await readSocial(),me,b.id,now);const {room,token}=await openFriendlyRoom(i,me);return reply({room:viewRoom(room,token),token});}if(b?.action==='create'){if(typeof b.peer!=='string'||b.peer.length>128)return reply({error:'Выберите шахматиста'},400);const id=randomUUID(),code=roomCode(),white=randomInt(2)===0;await changeSocial(s=>createInvitation(db,p,s,me,b.peer,b.control,b.color,id,code,white,now));return reply({id},201);}if(['accept','decline','cancel'].includes(b?.action)){await changeSocial(s=>respondInvitation(db,p,s,me,b.id,b.action,now));return reply({ok:true});}return reply({error:'Неизвестное действие'},400);}catch(e){return reply({error:e instanceof Error?e.message:'Не удалось выполнить действие'},400);}}
