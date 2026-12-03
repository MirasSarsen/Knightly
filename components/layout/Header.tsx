'use client';
import {useState} from 'react';
import Link from 'next/link';
import Logo from './Logo';
const nav=[['/students','Ученики'],['/trainers','Тренеры'],['/schedule','Расписание'],['/tournaments','Турниры'],['/tasks','Задания'],['/online-game','Играть'],['/passport','Мой паспорт'],['/competitions','Лига академии']];
export default function Header(){
  const [open,setOpen]=useState(false);
  return <header className="site-header">
    <div className="shell header-row">
      <Logo/>
      <nav aria-label="Основная навигация" className="header-nav desktop-nav">{nav.map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</nav>
      <div className="header-actions"><Link href="/login" className="action">Войти</Link><Link href="/register" className="action primary">Записаться</Link></div>
      <button type="button" className="action header-menu-toggle" aria-expanded={open} aria-controls="mobile-navigation" onClick={()=>setOpen(v=>!v)}>{open?'Закрыть':'☰ Меню'}</button>
    </div>
    <nav id="mobile-navigation" aria-label="Мобильная навигация" className={`shell mobile-nav ${open?'is-open':''}`}>
      {nav.map(([href,label])=><Link key={href} href={href} onClick={()=>setOpen(false)}>{label}</Link>)}
      <Link href="/login" onClick={()=>setOpen(false)}>Вход в академию</Link><Link href="/register" className="mobile-register" onClick={()=>setOpen(false)}>Записаться</Link>
    </nav>
  </header>;
}
