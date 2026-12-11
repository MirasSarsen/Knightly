import {premiumDenial} from '@/lib/premium-access';
import {NextResponse} from 'next/server';
import {joinRoom,playerToken,playRoom,resignRoom,RoomError,viewRoom} from '@/lib/online-room';
import {createRoom,readRoom,updateRoom} from '@/lib/online-store';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
function error(e:unknown){if(e instanceof RoomError)return reply({error:e.message},e.code);console.error('Chess room:',e);return reply({error:'Ошибка сервера. Попробуйте ещё раз.'},500);}
export async function GET(req:Request){try{const denied=await premiumDenial();if(denied)return denied;const code=new URL(req.url).searchParams.get('code'),token=req.headers.get('x-room-token');return reply({room:viewRoom(await readRoom(code),token)});}catch(e){return error(e);}}
export async function POST(req:Request){try{const denied=await premiumDenial();if(denied)return denied;if(Number(req.headers.get('content-length')||0)>4096)throw new RoomError('Слишком большой запрос.',413);const text=await req.text();if(text.length>4096)throw new RoomError('Слишком большой запрос.',413);let b:Record<string,unknown>;try{b=JSON.parse(text);if(!b||typeof b!=='object'||Array.isArray(b))throw Error();}catch{throw new RoomError('Некорректный запрос.',400);}if(b.action==='create'){const {room,token}=await createRoom();return reply({room:viewRoom(room,token),token},201);}if(b.action==='join'){const token=playerToken(),room=await updateRoom(b.code,r=>{joinRoom(r,token);});return reply({room:viewRoom(room,token),token});}const token=req.headers.get('x-room-token');if(b.action==='move'||b.action==='resign'){const room=await updateRoom(b.code,r=>{if(b.action==='move')playRoom(r,token,b.revision,b.move);else resignRoom(r,token,b.revision);});return reply({room:viewRoom(room,token)});}throw new RoomError('Неизвестное действие.',400);}catch(e){return error(e);}}
