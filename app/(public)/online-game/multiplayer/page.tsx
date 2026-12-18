import Link from 'next/link';
import OnlineGame from '@/components/chess/OnlineGame';
import {membershipPage} from '@/components/payments/MembershipPage';
export const dynamic='force-dynamic';
export default async function Page(){return membershipPage('Игра по сети',()=><div className="shell section-space"><div className="page-heading"><span className="eyebrow">ИГРА / ОНЛАЙН</span><h1>Игра по сети</h1><p>Найдите соперника для рейтинговой партии или создайте комнату для игры с другом.</p></div><nav className="game-switch" aria-label="Режим шахмат"><Link className="action" href="/online-game" prefetch={false}>Тренировка / локальная игра</Link><Link className="action primary" href="/online-game/multiplayer" prefetch={false} aria-current="page">Игра по сети</Link></nav><OnlineGame/></div>);}
