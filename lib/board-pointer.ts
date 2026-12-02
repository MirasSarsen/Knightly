/** Coordinates are relative to the board's content area, excluding its border. */
export function boardSquare(x:number,y:number,width:number,height:number,flipped:boolean):number|null{if(width<=0||height<=0||x<0||y<0||x>=width||y>=height)return null;const i=Math.floor(y/height*8)*8+Math.floor(x/width*8);return flipped?63-i:i;}
