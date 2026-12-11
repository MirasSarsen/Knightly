import Link from 'next/link';
import ChessGame from '@/components/chess/ChessGame';
import {membershipPage} from '@/components/payments/MembershipPage';
export const dynamic='force-dynamic';
export default async function Page(){return membershipPage('Играть',()=><div className="shell section-space"><div className="page-heading"><span className="eyebrow">PLAY / ANALYZE</span><h1>Шахматная лаборатория</h1><p>Играйте вдвоём или против компьютера, разбирайте позиции и сохраняйте партии.</p></div><nav className="game-switch" aria-label="Режим шахмат"><Link className="action primary" href="/online-game" prefetch={false} aria-current="page">Тренировка / локальная игра</Link><Link className="action" href="/online-game/multiplayer" prefetch={false}>Игра по сети</Link></nav><ChessGame initialPremium={true}/></div>);}
