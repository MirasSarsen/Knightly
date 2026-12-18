'use client';
import Image from 'next/image';
import {useRef,useState,type PointerEvent} from 'react';
import {boardSquare} from '@/lib/board-pointer';
import {inCheck,square,type Piece,type Position,type Move} from '@/lib/chess';
const kinds={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
export const labels={p:'Пешка',n:'Конь',b:'Слон',r:'Ладья',q:'Ферзь',k:'Король'};
export const pieceImage=(piece:Piece)=>`/images/pieces/${piece[0]==='w'?'white':'black'}/${kinds[piece[1] as keyof typeof kinds]}.png`;
type Props={position:Position;previous?:Position|null;flipped:boolean;selected:number|null;available:Move[];enabled:boolean;onSelect:(i:number)=>void;onTap:(i:number)=>void;onDrop:(from:number,to:number)=>void};
type Gesture={id:number;from:number;x:number;y:number;piece:Piece|null;position:Position;dragging:boolean};
type Drag={from:number;piece:Piece;x:number;y:number;size:number;over:number|null;position:Position};
export default function ChessBoard({position:p,previous,flipped,selected,available,enabled,onSelect,onTap,onDrop}:Props){
 const board=useRef<HTMLDivElement>(null),gesture=useRef<Gesture|null>(null);const [drag,setDrag]=useState<Drag|null>(null);
 const order=Array.from({length:64},(_,i)=>flipped?63-i:i);
 function hit(x:number,y:number){const r=board.current?.getBoundingClientRect();if(!r)return null;const left=r.left+board.current!.clientLeft,top=r.top+board.current!.clientTop,w=board.current!.clientWidth,h=board.current!.clientHeight;return boardSquare(x-left,y-top,w,h,flipped);}
 function down(e:PointerEvent<HTMLDivElement>){if(!enabled||!e.isPrimary||e.button!==0||gesture.current)return;const from=hit(e.clientX,e.clientY);if(from===null)return;const piece=p.board[from];gesture.current={id:e.pointerId,from,x:e.clientX,y:e.clientY,piece:piece?.[0]===p.turn?piece:null,position:p,dragging:false};e.currentTarget.setPointerCapture(e.pointerId);}
 function move(e:PointerEvent<HTMLDivElement>){const g=gesture.current;if(!g||g.id!==e.pointerId||!g.piece||!enabled||g.position!==p)return;if(!g.dragging){if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<5)return;g.dragging=true;onSelect(g.from);}const r=board.current!.getBoundingClientRect();setDrag({from:g.from,piece:g.piece,x:e.clientX,y:e.clientY,size:r.width/8*.95,over:hit(e.clientX,e.clientY),position:p});}
 function clear(){gesture.current=null;setDrag(null);}
 function finish(e:PointerEvent<HTMLDivElement>){const g=gesture.current;if(!g||g.id!==e.pointerId)return;const target=hit(e.clientX,e.clientY);clear();if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);if(!enabled||g.position!==p)return;if(g.dragging){if(target!==null&&target!==g.from)onDrop(g.from,target);}else if(target===g.from)onTap(g.from);}
 const active=enabled&&drag?.position===p?drag:null;
 return <><div ref={board} className={`chess-board interactive-board ${active?'dragging':''}`} role="group" aria-label="Шахматная доска" onPointerDown={down} onPointerMove={move} onPointerUp={finish} onPointerCancel={e=>{if(gesture.current?.id===e.pointerId)clear();}} onLostPointerCapture={e=>{if(gesture.current?.id===e.pointerId)clear();}} onContextMenu={e=>e.preventDefault()}>{order.map((i,j)=>{const piece=p.board[i],color=(Math.floor(i/8)+i%8)%2===0?'light':'dark',target=available.some(m=>m.to===i),check=piece===`${p.turn}k`&&inCheck(p),changed=previous&&previous.board[i]!==piece,hover=active?.over===i;return <button type="button" key={i} aria-label={`${square(i)} ${piece?(piece[0]==='w'?'белые ':'чёрные ')+labels[piece[1] as keyof typeof labels]:'пусто'}`} aria-pressed={selected===i} aria-disabled={!enabled} onClick={e=>{if(e.detail===0&&enabled)onTap(i);}} className={`chess-square ${color} ${selected===i?'selected':''} ${changed?'last':''} ${check?'checked':''} ${target?'target':''} ${hover?(target?'drop-valid':'drop-invalid'):''} ${enabled&&piece?.[0]===p.turn?'grabbable':''}`}>
 {j%8===0&&<span className="rank">{square(i)[1]}</span>}{j>=56&&<span className="file">{square(i)[0]}</span>}{piece&&<Image unoptimized width={112} height={112} draggable={false} alt="" className={active?.from===i?'piece-lifted':''} src={pieceImage(piece)}/>} {target&&<span className={piece?'capture-ring':'move-dot'}/>}</button>;})}</div>{active&&<Image unoptimized width={112} height={112} className="drag-piece" draggable={false} aria-hidden="true" alt="" src={pieceImage(active.piece)} style={{left:active.x,top:active.y,width:active.size,height:active.size}}/>}</>;
}
