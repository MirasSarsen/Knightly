import Link from 'next/link';
import {mainNavigation} from '@/lib/main-navigation';
export default function HomePage(){return <div className="shell section-space academy-home">
 <div className="academy-welcome"><h1>Шахматная академия</h1><p>Добро пожаловать! Выберите, что хотите сделать.</p><div className="academy-home-actions"><Link className="action primary" href="/register">Регистрация шахматиста</Link><Link className="action" href="/login">Войти</Link><Link className="action" href="/passport">Мой паспорт</Link></div></div>
 <h2 id="main-menu-heading">Главное меню</h2><nav aria-labelledby="main-menu-heading" className="academy-main-menu">{mainNavigation.map(item=><Link key={item.href} href={item.href} className="academy-menu-card"><span className="academy-menu-icon" aria-hidden="true">{item.icon}</span><span><strong>{item.title}</strong><small>{item.description}</small></span><span aria-hidden="true" className="academy-menu-arrow">›</span></Link>)}</nav>
 </div>}
