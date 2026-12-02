// Browser-only Supabase Realtime broadcast listener (Phoenix v1 JSON protocol).
// Messages are hints, never authoritative chess state. HTTP remains the fallback.
export function watchRoom(topic:string,onChange:()=>void,onStatus:(ready:boolean)=>void):()=>void{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key||!/^knightly:[a-f0-9]{64}$/.test(topic))return ()=>{};
 let closed=false,socket:WebSocket|undefined,retry:ReturnType<typeof setTimeout>|undefined,heartbeat:ReturnType<typeof setInterval>|undefined,deadline:ReturnType<typeof setTimeout>|undefined,ref=0,waiting:string|null=null,attempts=0;
 const channel=`realtime:${topic}`;
 function clearTimers(){clearInterval(heartbeat);clearTimeout(deadline);heartbeat=undefined;deadline=undefined;waiting=null;}
 function send(event:string,target:string,payload:object){const id=String(++ref);socket?.send(JSON.stringify({topic:target,event,payload,ref:id}));return id;}
 function connect(){
  if(closed)return;let endpoint:URL;
  try{endpoint=new URL('/realtime/v1/websocket',url);endpoint.protocol=endpoint.protocol==='https:'?'wss:':'ws:';endpoint.searchParams.set('apikey',key!);endpoint.searchParams.set('vsn','1.0.0');socket=new WebSocket(endpoint);}catch{onStatus(false);return;}
  const ws=socket;let joined=false,joinRef='';
  deadline=setTimeout(()=>ws.close(),10000);
  ws.onopen=()=>{const config={broadcast:{ack:false,self:false},presence:{key:''},postgres_changes:[],private:false};joinRef=send('phx_join',channel,{config,...(key!.startsWith('eyJ')?{access_token:key}:{})});};
  ws.onmessage=e=>{let msg;try{msg=JSON.parse(e.data);}catch{return;}if(msg.event==='phx_reply'&&msg.topic===channel&&String(msg.ref)===joinRef){if(msg.payload?.status!=='ok'){ws.close();return;}clearTimeout(deadline);joined=true;attempts=0;onStatus(true);onChange();return;}
   if(msg.topic==='phoenix'&&msg.event==='phx_reply'&&String(msg.ref)===waiting)waiting=null;
   if(msg.topic===channel&&['phx_error','phx_close'].includes(msg.event)){ws.close();return;}
   if(joined&&msg.topic===channel&&msg.event==='broadcast'&&msg.payload?.event==='room_changed')onChange();
  };
  heartbeat=setInterval(()=>{if(ws.readyState!==WebSocket.OPEN)return;if(waiting!==null){ws.close();return;}waiting=send('heartbeat','phoenix',{});},25000);
  ws.onerror=()=>ws.close();ws.onclose=()=>{clearTimers();onStatus(false);if(!closed)retry=setTimeout(connect,Math.min(30000,1000*2**Math.min(attempts++,5)));};
 }
 connect();return ()=>{closed=true;clearTimeout(retry);clearTimers();if(socket){socket.onclose=null;socket.close();}onStatus(false);};
}
