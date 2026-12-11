'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import Logo from './Logo';
import {mainNavigation} from '@/lib/main-navigation';
type Status={student:{name:string}|null;coach:{name:string}|null;admin:boolean;checkout?:boolean};
type Role='student'|'coach'|'admin';
export default function Header(){
 const pathname=usePathname();const router=useRouter();const previousRole=useRef<string|null>(null);
 const [open,setOpen]=useState(false),[status,setStatus]=useState<Status|null>(null),[failed,setFailed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  let active=true;let controller:AbortController|undefined;
  async function refresh(){
   controller?.abort();const request=new AbortController();controller=request;
   try{const r=await fetch('/api/account-status',{cache:'no-store',signal:request.signal});if(!r.ok)throw Error('Ошибка проверки входа');const data:Status=await r.json();if(active&&!request.signal.aborted){setStatus(data);setFailed(false);}}
   catch{if(active&&!request.signal.aborted){setStatus(null);setFailed(true);}}
  }
  void refresh();
  const timer=window.setInterval(()=>void refresh(),15000);
  const update=()=>{void refresh();};
  window.addEventListener('academy:session-changed',update);window.addEventListener('focus',update);window.addEventListener('pageshow',update);
  return ()=>{active=false;window.clearInterval(timer);controller?.abort();window.removeEventListener('academy:session-changed',update);window.removeEventListener('focus',update);window.removeEventListener('pageshow',update);};
 },[pathname]);
 const role:Role|null=status?(status.coach&&(pathname==='/coach'||!status.student)?'coach':status.student?'student':status.admin?'admin':null):null;
 useEffect(()=>{if(!status&&!failed)return;const next=role??(status?.checkout?'checkout':'guest');if(previousRole.current!==null&&previousRole.current!==next){setOpen(false);router.refresh();}previousRole.current=next;},[role,status,failed,router]);
 const profile=role==='student'?{href:'/passport',name:status?.student?.name,label:'Мой паспорт'}:role==='coach'?{href:'/coach',name:status?.coach?.name,label:'Кабинет тренера'}:role==='admin'?{href:'/dashboard',name:'Администратор',label:'Админка'}:null;
 async function logout(){
  if((!role&&!status?.checkout)||busy)return;setBusy(true);setError('');
  try{const r=role==='admin'?await fetch('/api/session',{method:'DELETE'}):await fetch((role==='student'||!role)?'/api/academy-progress':'/api/coaches',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});if(!r.ok)throw Error('Не удалось выйти. Попробуйте снова.');window.location.assign('/');}
  catch{setError('Не удалось выйти. Попробуйте снова.');setBusy(false);}
 }
 return <header className="site-header academy-simple-header"><div className="shell header-row"><Logo/><div className="academy-header-actions">
 {profile?<><Link href={profile.href} className="action primary min-w-0" aria-label={`${profile.label}: ${profile.name}`}><span className="min-w-0 text-left"><span className="block break-words">{profile.name}</span><span className="block text-xs">{profile.label}</span></span></Link><button type="button" className="action" disabled={busy} onClick={()=>void logout()}>{busy?'Выход…':'Выйти'}</button></>:status?.checkout?<><Link href="/passport#subscription" className="action primary">Оплата доступа</Link><button type="button" className="action" disabled={busy} onClick={()=>void logout()}>Отменить вход</button></>:status?<><Link href="/login" className="action">Войти</Link><Link href="/register" className="action primary academy-header-register">Регистрация</Link></>:failed?<Link href="/login" className="action">Личный кабинет</Link>:<span className="muted text-sm" role="status">Проверка входа…</span>}
 {role&&<button type="button" className="action" aria-expanded={open} aria-controls="academy-menu" onClick={()=>setOpen(v=>!v)}>{open?'Закрыть':'☰ Меню'}</button>}</div></div>
 {error&&<p className="shell error" role="alert">{error}</p>}
 {role&&open&&<nav id="academy-menu" aria-label="Основное меню" className="shell academy-main-menu academy-header-menu">{mainNavigation.map(item=><Link key={item.href} href={item.href} prefetch={false} onClick={()=>setOpen(false)} className="academy-menu-card"><span className="academy-menu-icon" aria-hidden="true">{item.icon}</span><span><strong>{item.title}</strong></span><span aria-hidden="true">›</span></Link>)}{status?.student&&<Link className="action" href="/passport" onClick={()=>setOpen(false)}>Мой паспорт</Link>}{status?.coach&&<Link className="action" href="/coach" onClick={()=>setOpen(false)}>Кабинет тренера</Link>}{status?.admin&&<Link className="action" href="/dashboard" onClick={()=>setOpen(false)}>Админка</Link>}</nav>}
 </header>;
}
