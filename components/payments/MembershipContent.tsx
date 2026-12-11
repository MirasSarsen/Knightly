'use client';
import {useEffect,useState,type ReactNode} from 'react';
import type {PremiumStatus} from '@/lib/premium-policy';
import PremiumGate from './PremiumGate';

// A server-authorized page is also rechecked when restored from the client router cache.
export default function MembershipContent({children,title,initialStatus}:{children:ReactNode;title:string;initialStatus:PremiumStatus}){
 const [status,setStatus]=useState<PremiumStatus|null>(null);
 useEffect(()=>{
  let mounted=true;let request:AbortController|undefined;let expiry:ReturnType<typeof setTimeout>|undefined;
  const unavailable:PremiumStatus={allowed:false,role:'guest',expiresAt:null,price:initialStatus.price,pending:false,unavailable:true};
  async function check(){
   request?.abort();const c=new AbortController();request=c;let timedOut=false;const timeout=setTimeout(()=>{timedOut=true;c.abort();},10000);
   try{
    const r=await fetch('/api/premium',{cache:'no-store',signal:c.signal});if(!r.ok)throw Error('Access unavailable');
    const s:PremiumStatus=await r.json();if(!mounted||c.signal.aborted)return;
    clearTimeout(expiry);
    if(s.allowed&&s.expiresAt!==null){
     const remaining=s.expiresAt-Date.now();
     if(remaining<=0){setStatus({...s,allowed:false});return;}
     if(remaining<=2147483647)expiry=setTimeout(()=>{setStatus({...s,allowed:false});void check();},remaining);
    }
    setStatus(s);
   }catch{if(mounted&&request===c&&(!c.signal.aborted||timedOut)){clearTimeout(expiry);setStatus(unavailable);}}finally{clearTimeout(timeout);}
  }
  const recheck=()=>{void check();};
  const sessionChanged=()=>{setStatus(null);void check();};
  const visible=()=>{if(document.visibilityState==='visible')recheck();};
  void check();const timer=setInterval(()=>void check(),15000);
  window.addEventListener('focus',recheck);window.addEventListener('pageshow',recheck);window.addEventListener('academy:session-changed',sessionChanged);document.addEventListener('visibilitychange',visible);
  return ()=>{mounted=false;request?.abort();clearTimeout(expiry);clearInterval(timer);window.removeEventListener('focus',recheck);window.removeEventListener('pageshow',recheck);window.removeEventListener('academy:session-changed',sessionChanged);document.removeEventListener('visibilitychange',visible);};
 },[initialStatus.price]);
 if(!status)return <section className="shell section-space"><p role="status" className="muted">Проверяем доступ к академии…</p></section>;
 if(!status.allowed)return <PremiumGate status={status} title={title}/>;
 return <>{children}</>;
}
