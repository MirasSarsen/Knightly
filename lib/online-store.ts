import {mkdirSync,readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {newRoom,playerToken,roomCode,RoomError,type Room} from './online-room';
const dir=()=>join(process.env.KNIGHTLY_DATA_DIR||join(process.cwd(),'storage'),'rooms');
export function normalizeCode(value:unknown){if(typeof value!=='string'||!(/^[A-F0-9]{10}$/i.test(value.trim())))throw new RoomError('Введите код из 10 символов.',400);return value.trim().toUpperCase();}
export function readRoom(value:unknown):Room{const code=normalizeCode(value);try{return JSON.parse(readFileSync(join(dir(),code+'.json'),'utf8'));}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')throw new RoomError('Комната не найдена.',404);throw e;}}
export function saveRoom(r:Room){mkdirSync(dir(),{recursive:true});const file=join(dir(),normalizeCode(r.code)+'.json'),temp=file+'.'+randomUUID()+'.tmp';writeFileSync(temp,JSON.stringify(r),{mode:0o600});renameSync(temp,file);}
export function createRoom(){let code=roomCode();while(existsSync(join(dir(),code+'.json')))code=roomCode();const token=playerToken(),room=newRoom(code,token);saveRoom(room);return {room,token};}
// All mutations are synchronous within one Node process: no await between read and save.
export function updateRoom(value:unknown,fn:(r:Room)=>void){const r=readRoom(value);fn(r);saveRoom(r);return r;}
