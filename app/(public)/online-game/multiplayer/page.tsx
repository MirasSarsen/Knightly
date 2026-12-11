import Link from 'next/link';
import OnlineGame from '@/components/chess/OnlineGame';
import {premiumAccess} from '@/lib/premium-access';
import PremiumGate from '@/components/payments/PremiumGate';
export const dynamic='force-dynamic';
export default async function Page(){const status=await premiumAccess();if(!status.allowed)return <PremiumGate status={status} title="Игра по сети"/>;return <div className="shell section-space"><div className="page-heading"><span className="eyebrow">PLAY / MULTIPLAYER</span><h1>Игра по сети</h1><p>Создайте комнату и пригласите друга с другого компьютера или телефона.</p></div><nav className="game-switch" aria-label="Режим шахмат"><Link className="action" href="/online-game">Тренировка / локальная игра</Link><Link className="action primary" href="/online-game/multiplayer" aria-current="page">Игра по сети</Link></nav><OnlineGame/></div>}
