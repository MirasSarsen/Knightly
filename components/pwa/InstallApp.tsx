'use client';
import {useEffect,useState} from 'react';
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
export default function InstallApp(){
 const [prompt,setPrompt]=useState<InstallEvent|null>(null),[installed,setInstalled]=useState(false),[help,setHelp]=useState(false);
 useEffect(()=>{const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone);const check=requestAnimationFrame(()=>setInstalled(standalone()));const capture=(e:Event)=>{e.preventDefault();setPrompt(e as InstallEvent);};const done=()=>{setInstalled(true);setPrompt(null);};window.addEventListener('beforeinstallprompt',capture);window.addEventListener('appinstalled',done);if('serviceWorker' in navigator&&process.env.NODE_ENV==='production')navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(e=>console.warn('PWA registration failed',e));return()=>{cancelAnimationFrame(check);window.removeEventListener('beforeinstallprompt',capture);window.removeEventListener('appinstalled',done);};},[]);
 async function install(){if(!prompt){setHelp(v=>!v);return;}try{await prompt.prompt();const result=await prompt.userChoice;if(result.outcome==='accepted')setHelp(false);}catch{setHelp(true);}finally{setPrompt(null);}}
 if(installed)return null;
 return <div className="grid gap-2"><button type="button" className="action w-fit" onClick={()=>void install()}>↓ Установить приложение</button>{help&&<div className="panel text-sm grid gap-2"><p><strong>Android / Chrome:</strong> меню ⋮ → Установить приложение или Добавить на главный экран.</p><p><strong>iPhone / Safari:</strong> Поделиться → На экран «Домой».</p><p><strong>Компьютер:</strong> значок установки в адресной строке или меню браузера.</p><p className="muted">Доступность зависит от браузера. Установка бесплатна.</p></div>}</div>;
}
