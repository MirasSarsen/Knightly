import {randomBytes,createHash} from 'node:crypto';
import {fromFEN,toFEN,legalMoves,notation,apply,status,type Color} from './chess';
import type {RoomView} from './online-types';
import {type TimeControl} from './time-control';
export class RoomError extends Error {constructor(message:string,public readonly code:number){super(message);}}
export type Clock={control:TimeControl;w:number;b:number;increment:number;since:number|null};
export type Room={code:string;revision:number;fens:string[];moves:string[];lastMove:RoomView['lastMove'];white:string;black:string|null;resigned:Color|null;createdAt:number;updatedAt:number;clock?:Clock;rated?:boolean;aborted?:boolean;drawOffer?:Color|null;agreedDraw?:boolean;members?:{inviteId:string;w:string;b:string;readyW:boolean;readyB:boolean}};
export const roomCode=()=>randomBytes(5).toString('hex').toUpperCase();
export const playerToken=()=>randomBytes(32).toString('hex');
export function newRoom(code:string,white:string,control?:TimeControl,now=Date.now()):Room{const room:Room={code,revision:0,fens:[toFEN(fromFEN())],moves:[],lastMove:null,white,black:null,resigned:null,createdAt:now,updatedAt:now};if(control){const [minutes,seconds]=control.split('+').map(Number);room.clock={control,w:minutes*60000,b:minutes*60000,increment:seconds*1000,since:null};}return room;}
export function newFriendlyRoom(code:string,inviteId:string,w:string,b:string,control:TimeControl,now=Date.now(),rated=false):Room{const r=newRoom(code,playerToken(),control,now);r.black=playerToken();r.rated=rated;r.members={inviteId,w,b,readyW:false,readyB:false};return r;}
export function memberToken(r:Room,id:string|null){if(!r.members||!id)throw new RoomError('Доступ только участникам приглашения.',403);if(r.members.w===id)return r.white;if(r.members.b===id&&r.black)return r.black;throw new RoomError('Доступ только участникам приглашения.',403);}
export function readyFriendly(r:Room,id:string,now=Date.now()){memberToken(r,id);if(r.aborted)throw new RoomError('Матч отменён.',409);const m=r.members!,wasReady=m.readyW&&m.readyB,revision=r.revision;if(m.w===id&&!m.readyW){m.readyW=true;r.revision++;}if(m.b===id&&!m.readyB){m.readyB=true;r.revision++;}if(!wasReady&&m.readyW&&m.readyB&&r.clock?.since===null){r.clock.since=now;r.revision++;}if(r.revision!==revision)r.updatedAt=now;return r;}
export function playerColor(r:Room,token:unknown):Color{if(typeof token==='string'&&token.length===64){if(r.white===token)return 'w';if(r.black===token)return 'b';}throw new RoomError('Недействительный ключ игрока. Откройте комнату в исходном браузере.',403);}
export const roomTopic=(r:Room)=>'knightly:'+createHash('sha256').update('notify:'+r.white).digest('hex');
export function isJoined(r:Room){return !!r.black&&(!r.members||(r.members.readyW&&r.members.readyB));}
function activePosition(r:Room){const history=r.fens.map(f=>fromFEN(f));const p=history[history.length-1];return {p,state:status(p,history)};}
export function clockState(r:Room,now=Date.now()){
 if(!r.clock)return null;const {p,state}=activePosition(r),c=r.clock;
 const running=isJoined(r)&&c.since!==null&&!r.resigned&&!r.agreedDraw&&['playing','check'].includes(state)?p.turn:null;
 const elapsed=running&&c.since!==null?Math.max(0,now-c.since):0;
 const w=Math.max(0,c.w-(running==='w'?elapsed:0)),b=Math.max(0,c.b-(running==='b'?elapsed:0));
 const flagged:Color|null=running&&(running==='w'?w:b)<=0?running:null;
 // A bare king can never deliver mate. Other uncommon dead positions need arbiter review.
 const timeoutDraw=!!flagged&&!p.board.some(piece=>piece&&piece[0]!==flagged&&piece[1]!=='k');
 return {control:c.control,w,b,running:flagged?null:running,flagged,timeoutDraw,sampledAt:now};
}
export function viewRoom(r:Room,token:unknown,now=Date.now()):RoomView{return {code:r.code,revision:r.revision,fens:r.fens,moves:r.moves,lastMove:r.lastMove,joined:isJoined(r),color:playerColor(r,token),resigned:r.resigned,createdAt:r.createdAt,realtimeTopic:roomTopic(r),clock:clockState(r,now),drawOffer:r.drawOffer??null,agreedDraw:!!r.agreedDraw,friendly:!!r.members&&!r.rated,rated:!!r.rated,aborted:!!r.aborted};}
export function joinRoom(r:Room,token:string,now=Date.now()){if(r.members||r.black)throw new RoomError('Комната уже заполнена.',409);r.black=token;if(r.clock)r.clock.since=now;r.revision++;r.updatedAt=now;return r;}
function assertActive(r:Room,token:unknown,revision:unknown,now:number){const color=playerColor(r,token);if(revision!==r.revision)throw new RoomError('Позиция изменилась. Дождитесь синхронизации.',409);if(!isJoined(r))throw new RoomError('Ожидаем второго игрока.',409);const {p,state}=activePosition(r);const clock=clockState(r,now);if(r.aborted||r.resigned||r.agreedDraw||clock?.flagged||!['playing','check'].includes(state))throw new RoomError('Партия уже завершена.',409);return {color,p,clock};}
export function playRoom(r:Room,token:unknown,revision:unknown,raw:unknown,now=Date.now()){const {color,p,clock}=assertActive(r,token,revision,now);if(color!==p.turn)throw new RoomError('Сейчас ход соперника.',409);if(!raw||typeof raw!=='object')throw new RoomError('Некорректный ход.',400);const m=raw as Record<string,unknown>;if(typeof m.from!=='number'||typeof m.to!=='number'||!Number.isInteger(m.from)||!Number.isInteger(m.to)||m.from<0||m.from>63||m.to<0||m.to>63)throw new RoomError('Некорректные клетки.',400);const move=legalMoves(p,m.from).find(x=>x.to===m.to&&x.promotion===m.promotion);if(!move)throw new RoomError('Нелегальный ход.',400);if(r.moves.length>=2000)throw new RoomError('Достигнут лимит длины партии.',409);r.moves.push(notation(p,move));r.fens.push(toFEN(apply(p,move)));r.lastMove={from:move.from,to:move.to};if(r.clock&&clock){r.clock.w=clock.w;r.clock.b=clock.b;r.clock[color]+=r.clock.increment;r.clock.since=now;}if(r.drawOffer&&r.drawOffer!==color)r.drawOffer=null;r.revision++;r.updatedAt=now;return r;}
function stopClock(r:Room,c:ReturnType<typeof clockState>){if(r.clock&&c){r.clock.w=c.w;r.clock.b=c.b;r.clock.since=null;}}
export function resignRoom(r:Room,token:unknown,revision:unknown,now=Date.now()){const {color,clock}=assertActive(r,token,revision,now);stopClock(r,clock);r.resigned=color;r.drawOffer=null;r.revision++;r.updatedAt=now;return r;}
export function drawRoom(r:Room,token:unknown,revision:unknown,action:'offer-draw'|'accept-draw'|'decline-draw',now=Date.now()){const {color,clock}=assertActive(r,token,revision,now);if(action==='offer-draw'){if(r.drawOffer)throw new RoomError('Предложение ничьей уже существует.',409);r.drawOffer=color;}else{if(!r.drawOffer||r.drawOffer===color)throw new RoomError('Нет предложения от соперника.',409);r.drawOffer=null;if(action==='accept-draw'){stopClock(r,clock);r.agreedDraw=true;}}r.revision++;r.updatedAt=now;return r;}
