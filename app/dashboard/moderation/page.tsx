import {isAdmin} from '@/lib/auth';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import LeagueModeration from '@/components/academy/LeagueModeration';
export const dynamic='force-dynamic';
export default async function Page(){if(!await isAdmin())redirect('/dashboard');return <div className="shell section-space"><Link className="action academy-large-action mb-5" href="/dashboard">← Главное меню</Link><LeagueModeration/></div>;}
