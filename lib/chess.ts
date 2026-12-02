export type Color = 'w' | 'b';
export type Kind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type Piece = `${Color}${Kind}`;
export type Move = {from:number;to:number;promotion?:Kind;castle?:'K'|'Q';ep?:boolean};
export type Position = {board:(Piece|null)[];turn:Color;castling:string;ep:number|null;halfmove:number;fullmove:number};
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const other = (c:Color):Color => c==='w'?'b':'w';
export const square = (i:number) => 'abcdefgh'[i%8]+(8-Math.floor(i/8));
export const index = (s:string) => /^[a-h][1-8]$/.test(s)? (8-Number(s[1]))*8+'abcdefgh'.indexOf(s[0]):-1;
const inside=(r:number,c:number)=>r>=0&&r<8&&c>=0&&c<8;
const rookDirs=[[1,0],[-1,0],[0,1],[0,-1]];
const bishopDirs=[[1,1],[1,-1],[-1,1],[-1,-1]];
const kingDirs=[...rookDirs,...bishopDirs];
const knightDirs=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
const promotions:Kind[]=['q','r','b','n'];
export function fromFEN(fen=START_FEN):Position {
 const [placement,turn,rights,ep,half='0',full='1']=fen.trim().split(/\s+/);
 const rows=placement.split('/'); if(rows.length!==8||!['w','b'].includes(turn)||!/^(-|K?Q?k?q?)$/.test(rights??'')||!rights||!(ep==='-'||/^[a-h][36]$/.test(ep??''))) throw Error('Некорректный FEN');
 const board:(Piece|null)[]=[];
 for(const row of rows){const start=board.length;for(const char of row){if(/^[1-8]$/.test(char))board.push(...Array(Number(char)).fill(null));else if(/^[prnbqkPRNBQK]$/.test(char))board.push(((char===char.toUpperCase()?'w':'b')+char.toLowerCase()) as Piece);else throw Error('Некорректная фигура');}if(board.length-start!==8)throw Error('Некорректная строка доски');}
 if(board.filter(p=>p==='wk').length!==1||board.filter(p=>p==='bk').length!==1||!/^\d+$/.test(half)||!/^\d+$/.test(full)||Number(full)<1)throw Error('Некорректная позиция');
 return {board,turn:turn as Color,castling:rights==='-'?'':rights,ep:ep==='-'?null:index(ep),halfmove:Number(half),fullmove:Number(full)};
}
export function toFEN(p:Position){let placement='';for(let r=0;r<8;r++){let n=0;for(let c=0;c<8;c++){const piece=p.board[r*8+c];if(!piece){n++;continue;}if(n){placement+=n;n=0;}placement+=piece[0]==='w'?piece[1].toUpperCase():piece[1];}if(n)placement+=n;if(r<7)placement+='/';}return `${placement} ${p.turn} ${p.castling||'-'} ${p.ep===null?'-':square(p.ep)} ${p.halfmove} ${p.fullmove}`;}
export function attacked(p:Position,target:number,by:Color):boolean {
 if(target<0)return false; const r=Math.floor(target/8),c=target%8;
 const has=(rr:number,cc:number,k:Kind)=>inside(rr,cc)&&p.board[rr*8+cc]===`${by}${k}`;
 const pawnRow=r+(by==='w'?1:-1); if(has(pawnRow,c-1,'p')||has(pawnRow,c+1,'p'))return true;
 if(knightDirs.some(([dr,dc])=>has(r+dr,c+dc,'n'))||kingDirs.some(([dr,dc])=>has(r+dr,c+dc,'k')))return true;
 for(const [dr,dc] of kingDirs){let rr=r+dr,cc=c+dc;while(inside(rr,cc)){const piece=p.board[rr*8+cc];if(piece){if(piece[0]===by&&(piece[1]==='q'||piece[1]===(dr&&dc?'b':'r')))return true;break;}rr+=dr;cc+=dc;}}
 return false;
}
export function inCheck(p:Position,c=p.turn){return attacked(p,p.board.indexOf(`${c}k`),other(c));}
function pseudo(p:Position,from:number):Move[]{
 const piece=p.board[from];if(!piece||piece[0]!==p.turn)return [];const color=p.turn,kind=piece[1],r=Math.floor(from/8),c=from%8,moves:Move[]=[];
 const add=(rr:number,cc:number,extra:Partial<Move>={})=>{if(!inside(rr,cc))return false;const to=rr*8+cc,t=p.board[to];if(t?.[0]===color||t?.[1]==='k')return false;if(kind==='p'&&(rr===0||rr===7)){for(const promotion of promotions)moves.push({from,to,promotion,...extra});}else moves.push({from,to,...extra});return !t;};
 if(kind==='p'){const d=color==='w'?-1:1;if(inside(r+d,c)&&!p.board[(r+d)*8+c]){add(r+d,c);if(r===(color==='w'?6:1)&&!p.board[(r+2*d)*8+c])add(r+2*d,c);}for(const dc of [-1,1]){const cc=c+dc,rr=r+d;if(!inside(rr,cc))continue;const to=rr*8+cc,t=p.board[to];if(t&&t[0]!==color)add(rr,cc);else if(!t&&p.ep===to&&p.board[r*8+cc]===`${other(color)}p`)add(rr,cc,{ep:true});}return moves;}
 if(kind==='n'||kind==='k'){for(const [dr,dc] of kind==='n'?knightDirs:kingDirs)add(r+dr,c+dc);if(kind==='k'&&from===(color==='w'?60:4)&&!inCheck(p)){for(const side of ['K','Q'] as const){const right=color==='w'?side:side.toLowerCase();const rook=from+(side==='K'?3:-4);const steps=side==='K'?[1,2]:[-1,-2,-3];if(p.castling.includes(right)&&p.board[rook]===`${color}r`&&steps.every(s=>!p.board[from+s])&&steps.slice(0,2).every(s=>!attacked(p,from+s,other(color))))moves.push({from,to:from+(side==='K'?2:-2),castle:side});}}return moves;}
 for(const [dr,dc] of kind==='b'?bishopDirs:kind==='r'?rookDirs:kingDirs){let rr=r+dr,cc=c+dc;while(inside(rr,cc)&&add(rr,cc)){rr+=dr;cc+=dc;}}return moves;
}
export function apply(p:Position,m:Move):Position {
 const board=p.board.slice(),piece=board[m.from];if(!piece)throw Error('Пустая клетка');const captured=board[m.to];board[m.from]=null;board[m.to]=m.promotion?`${p.turn}${m.promotion}`:piece;
 if(m.ep)board[m.to+(p.turn==='w'?8:-8)]=null;
 if(m.castle){const rf=m.from+(m.castle==='K'?3:-4),rt=m.from+(m.castle==='K'?1:-1);board[rt]=board[rf];board[rf]=null;}
 let rights=p.castling;if(piece[1]==='k')rights=rights.replace(p.turn==='w'?/[KQ]/g:/[kq]/g,'');for(const [i,key] of [[0,'q'],[7,'k'],[56,'Q'],[63,'K']] as const){if(m.from===i||m.to===i)rights=rights.replace(key,'');}
 return {board,turn:other(p.turn),castling:rights,ep:piece[1]==='p'&&Math.abs(m.to-m.from)===16?(m.from+m.to)/2:null,halfmove:piece[1]==='p'||captured||m.ep?0:p.halfmove+1,fullmove:p.fullmove+(p.turn==='b'?1:0)};
}
export function legalMoves(p:Position,from?:number):Move[]{const candidates=from===undefined?p.board.flatMap((_,i)=>pseudo(p,i)):pseudo(p,from);return candidates.filter(m=>!inCheck(apply(p,m),p.turn));}
export function positionKey(p:Position){const fields=toFEN(p).split(' ');if(p.ep!==null&&!legalMoves(p).some(m=>m.ep))fields[3]='-';return fields.slice(0,4).join(' ');}
export function status(p:Position,history:Position[]=[]):'checkmate'|'stalemate'|'draw-material'|'draw-50'|'draw-repetition'|'check'|'playing'{const moves=legalMoves(p);if(!moves.length)return inCheck(p)?'checkmate':'stalemate';const material=p.board.map((piece,i)=>({piece,i})).filter(({piece})=>piece&&piece[1]!=='k');if(material.length===0||(material.length===1&&['b','n'].includes(material[0].piece![1]))||(material.every(({piece})=>piece![1]==='b')&&new Set(material.map(({i})=>(Math.floor(i/8)+i%8)%2)).size===1))return 'draw-material';if(p.halfmove>=100)return 'draw-50';const key=positionKey(p);if(history.filter(x=>positionKey(x)===key).length>=3)return 'draw-repetition';return inCheck(p)?'check':'playing';}
export function notation(p:Position,m:Move){const piece=p.board[m.from]!,capture=Boolean(p.board[m.to]||m.ep);let text='';if(m.castle)text=m.castle==='K'?'O-O':'O-O-O';else{if(piece[1]==='p')text=capture?square(m.from)[0]:'';else{ text=piece[1].toUpperCase();const others=legalMoves(p).filter(x=>x.from!==m.from&&x.to===m.to&&p.board[x.from]===piece);if(others.length){const sameFile=others.some(x=>x.from%8===m.from%8),sameRank=others.some(x=>Math.floor(x.from/8)===Math.floor(m.from/8));text+=!sameFile?square(m.from)[0]:!sameRank?square(m.from)[1]:square(m.from);}}text+=(capture?'x':'')+square(m.to)+(m.promotion?'='+m.promotion.toUpperCase():'');}const next=apply(p,m);if(inCheck(next))text+=legalMoves(next).length?'+':'#';return text;}
const value:Record<Kind,number>={p:100,n:320,b:330,r:500,q:900,k:0};
export function evaluate(p:Position){return p.board.reduce((sum,piece,i)=>{if(!piece)return sum;const c=piece[0] as Color,k=piece[1] as Kind;const center=7-Math.abs(3.5-i%8)-Math.abs(3.5-Math.floor(i/8));return sum+(c==='w'?1:-1)*(value[k]+(['n','b','p'].includes(k)?center*5:0));},0);}
export function bestMove(p:Position):Move|undefined {const color=p.turn,sign=color==='w'?1:-1;let best:Move|undefined,score=-Infinity;for(const m of legalMoves(p)){const next=apply(p,m),replies=legalMoves(next);let current:number;if(!replies.length)current=inCheck(next)?100000:0;else current=Math.min(...replies.map(reply=>{const after=apply(next,reply);return !legalMoves(after).length?(inCheck(after)?-100000:0):sign*evaluate(after);}));if(current>score){score=current;best=m;}}return best;}
