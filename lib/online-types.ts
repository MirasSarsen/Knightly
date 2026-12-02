import type {Color} from './chess';
export type RoomView={code:string;revision:number;fens:string[];moves:string[];lastMove:{from:number;to:number}|null;joined:boolean;color:Color;resigned:Color|null;createdAt:number};
export type RoomSession={code:string;token:string};
export type RoomResponse={room:RoomView;token?:string};
