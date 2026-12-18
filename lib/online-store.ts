import type {TimeControl} from './time-control';
import type {Invitation} from './friendly-invitations';
import {cloudEnabled,cloudRead,cloudInsert,cloudCAS} from './cloud-store';
import {mkdirSync,readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {newRoom,newFriendlyRoom,readyFriendly,memberToken,playerToken,roomCode,roomTopic,RoomError,type Room} from './online-room';
const dir=()=>join(process.env.KNIGHTLY_DATA_DIR||join(process.cwd(),'storage'),'rooms');
export function normalizeCode(value:unknown){if(typeof value!=='string'||!(/^[A-F0-9]{10}$/i.test(value.trim())))throw new RoomError('Введите код из 10 символов.',400);return value.trim().toUpperCase();}
function readLocalRoom(value:unknown):Room{const code=normalizeCode(value);try{return JSON.parse(readFileSync(join(dir(),code+'.json'),'utf8'));}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')throw new RoomError('Комната не найдена.',404);throw e;}}
function saveRoom(r:Room){mkdirSync(dir(),{recursive:true});const file=join(dir(),normalizeCode(r.code)+'.json'),temp=file+'.'+randomUUID()+'.tmp';writeFileSync(temp,JSON.stringify(r),{mode:0o600});renameSync(temp,file);}
function createLocalRoom(control?:TimeControl){let code=roomCode();while(existsSync(join(dir(),code+'.json')))code=roomCode();const token=playerToken(),room=newRoom(code,token,control);saveRoom(room);return {room,token};}
// All mutations are synchronous within one Node process: no await between read and save.
function updateLocalRoom(value:unknown,fn:(r:Room)=>void){const r=readLocalRoom(value);fn(r);saveRoom(r);return r;}

export async function readRoom(value:unknown):Promise<Room>{
 const code=normalizeCode(value);if(!cloudEnabled())return readLocalRoom(code);
 const row=await cloudRead<Room>('knightly_rooms',code);if(!row)throw new RoomError('Комната не найдена.',404);return row.state;
}
export async function createRoom(control?:TimeControl){
 if(!cloudEnabled())return createLocalRoom(control);
 for(let i=0;i<5;i++){const code=roomCode(),token=playerToken(),room=newRoom(code,token,control);if(await cloudInsert('knightly_rooms',code,{...room,realtimeTopic:roomTopic(room)}))return {room,token};}
 throw new RoomError('Не удалось создать комнату. Повторите попытку.',503);
}
export async function updateRoom(value:unknown,fn:(r:Room)=>void):Promise<Room>{
 const code=normalizeCode(value);if(!cloudEnabled())return updateLocalRoom(code,fn);
 const row=await cloudRead<Room>('knightly_rooms',code);if(!row)throw new RoomError('Комната не найдена.',404);
 const room=row.state;fn(room);
 if(!await cloudCAS('knightly_rooms',code,row.revision,{...room,realtimeTopic:roomTopic(room)}))throw new RoomError('Позиция изменилась. Дождитесь синхронизации.',409);
 return room;
}

// Invitation id + room code are stable across retries. No second room for a repeated accept.
export async function openFriendlyRoom(i:Invitation,me:string){
 if(i.status!=='accepted'||(i.white!==me&&i.black!==me))throw new RoomError('Доступ запрещён.',403);
 const fresh=()=>newFriendlyRoom(i.code,i.id,i.white,i.black,i.control,Date.now(),!!i.rated);
 if(!cloudEnabled()){
  if(!existsSync(join(dir(),normalizeCode(i.code)+'.json')))saveRoom(fresh());
  const room=updateLocalRoom(i.code,r=>{if(r.members?.inviteId!==i.id||r.members.w!==i.white||r.members.b!==i.black||!!r.rated!==!!i.rated)throw new RoomError('Конфликт комнаты.',409);readyFriendly(r,me);});return {room,token:memberToken(room,me)};
 }
 const first=await cloudRead<Room>('knightly_rooms',i.code);if(!first){const r=fresh();await cloudInsert('knightly_rooms',i.code,{...r,realtimeTopic:roomTopic(r)});}
 for(let attempt=0;attempt<5;attempt++){try{const room=await updateRoom(i.code,r=>{if(r.members?.inviteId!==i.id||r.members.w!==i.white||r.members.b!==i.black||!!r.rated!==!!i.rated)throw new RoomError('Конфликт комнаты.',409);readyFriendly(r,me);});return {room,token:memberToken(room,me)};}catch(e){if(!(e instanceof RoomError)||e.code!==409||attempt===4)throw e;}}
 throw new RoomError('Не удалось открыть партию.',503);
}
