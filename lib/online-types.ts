import type {Color} from './chess';
import type {TimeControl} from './time-control';
export type RoomView={code:string;revision:number;fens:string[];moves:string[];lastMove:{from:number;to:number}|null;joined:boolean;color:Color;resigned:Color|null;createdAt:number;realtimeTopic?:string;clock?:{control:TimeControl;w:number;b:number;running:Color|null;flagged:Color|null;timeoutDraw:boolean;sampledAt:number}|null;drawOffer?:Color|null;agreedDraw?:boolean;friendly?:boolean;rated?:boolean;aborted?:boolean};
export type RoomSession={code:string;token:string};
export type RoomResponse={room:RoomView;token?:string};
