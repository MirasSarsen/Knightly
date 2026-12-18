import {archiveFinished} from '@/lib/game-history-store';
import {premiumDenial,paidStudentId} from '@/lib/premium-access';
import {NextResponse} from 'next/server';
import {joinRoom,playerToken,playRoom,resignRoom,drawRoom,memberToken,RoomError,viewRoom,type Room} from '@/lib/online-room';
import {isTimeControl} from '@/lib/time-control';
import {createRoom,readRoom,updateRoom} from '@/lib/online-store';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
function error(e:unknown){if(e instanceof RoomError)return reply({error:e.message},e.code);console.error('Chess room:',e);return reply({error:'Ошибка сервера. Попробуйте ещё раз.'},500);}
async function archive(room:Room){try{await archiveFinished(room);}catch(e){console.error('Game archive pending:',e);}}
function checkAccount(r:Room,me:string|null,token:unknown){if(r.members&&memberToken(r,me)!==token)throw new RoomError('Доступ только участникам приглашения.',403);}
export async function GET(req:Request){try{const denied=await premiumDenial();if(denied)return denied;const code=new URL(req.url).searchParams.get('code'),token=req.headers.get('x-room-token'),room=await readRoom(code);if(room.members)checkAccount(room,await paidStudentId(),token);const view=viewRoom(room,token);await archive(room);return reply({room:view});}catch(e){return error(e);}}
export async function POST(req:Request){try{const denied=await premiumDenial();if(denied)return denied;if(Number(req.headers.get('content-length')||0)>4096)throw new RoomError('Слишком большой запрос.',413);const text=await req.text();if(text.length>4096)throw new RoomError('Слишком большой запрос.',413);let b:Record<string,unknown>;try{b=JSON.parse(text);if(!b||typeof b!=='object'||Array.isArray(b))throw Error();}catch{throw new RoomError('Некорректный запрос.',400);}
 if(b.action==='create'){const control=b.control??'10+5';if(!isTimeControl(control))throw new RoomError('Выберите контроль времени.',400);const {room,token}=await createRoom(control);return reply({room:viewRoom(room,token),token},201);}
 if(b.action==='join'){const token=playerToken(),room=await updateRoom(b.code,r=>{joinRoom(r,token);});return reply({room:viewRoom(room,token),token});}
 const token=req.headers.get('x-room-token');if(b.action==='move'||b.action==='resign'||b.action==='offer-draw'||b.action==='accept-draw'||b.action==='decline-draw'){const before=await readRoom(b.code),me=before.members?await paidStudentId():null;const room=await updateRoom(b.code,r=>{checkAccount(r,me,token);if(b.action==='move')playRoom(r,token,b.revision,b.move);else if(b.action==='resign')resignRoom(r,token,b.revision);else if(b.action==='offer-draw'||b.action==='accept-draw'||b.action==='decline-draw')drawRoom(r,token,b.revision,b.action);});const view=viewRoom(room,token);await archive(room);return reply({room:view});}throw new RoomError('Неизвестное действие.',400);
}catch(e){return error(e);}}
