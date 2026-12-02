import Link from 'next/link';
import Logo from './Logo';
const nav=[['/students','Ученики'],['/trainers','Тренеры'],['/schedule','Расписание'],['/tournaments','Турниры'],['/tasks','Задания'],['/online-game','Играть']];
export default function Header(){return <header className="site-header"><div className="shell header-row"><Logo/><nav aria-label="Основная навигация" className="header-nav">{nav.map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</nav><div className="flex gap-2"><Link href="/dashboard" className="action">Кабинет</Link><Link href="/register" className="action primary hidden sm:inline-flex">Записаться</Link></div></div></header>}
