'use client';
import {useState} from 'react';
import Link from 'next/link';
import Logo from './Logo';
import {mainNavigation} from '@/lib/main-navigation';
export default function Header(){
 const [open,setOpen]=useState(false);
 return <header className="site-header academy-simple-header"><div className="shell header-row"><Logo/><div className="academy-header-actions"><Link href="/login" className="action">Войти</Link><Link href="/register" className="action primary academy-header-register">Регистрация</Link><button type="button" className="action" aria-expanded={open} aria-controls="academy-menu" onClick={()=>setOpen(v=>!v)}>{open?'Закрыть':'☰ Меню'}</button></div></div>
 {open&&<nav id="academy-menu" aria-label="Основное меню" className="shell academy-main-menu academy-header-menu">{mainNavigation.map(item=><Link key={item.href} href={item.href} onClick={()=>setOpen(false)} className="academy-menu-card"><span className="academy-menu-icon" aria-hidden="true">{item.icon}</span><span><strong>{item.title}</strong></span><span aria-hidden="true">›</span></Link>)}<Link className="action" href="/passport" onClick={()=>setOpen(false)}>Мой паспорт</Link><Link className="action" href="/register" onClick={()=>setOpen(false)}>Регистрация шахматиста</Link></nav>}
 </header>;
}
