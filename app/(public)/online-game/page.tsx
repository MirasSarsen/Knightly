import Link from 'next/link';
import ChessGame from '@/components/chess/ChessGame';
import {premiumAccess} from '@/lib/premium-access';
export const dynamic='force-dynamic';
export default async function Page(){const status=await premiumAccess();return <div className="shell section-space"><div className="page-heading"><span className="eyebrow">PLAY / ANALYZE</span><h1>Шахматная лаборатория</h1><p>Играйте вдвоём или против компьютера, разбирайте позиции и сохраняйте партии.</p></div><nav className="game-switch" aria-label="Режим шахмат"><Link className="action primary" href="/online-game" aria-current="page">Тренировка / локальная игра</Link><Link className="action" href="/online-game/multiplayer">Игра по сети</Link></nav><ChessGame initialPremium={status.allowed}/></div>}
