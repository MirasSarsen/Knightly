import {isAdmin} from '@/lib/auth';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import CoachAccessAdmin from '@/components/academy/CoachAccessAdmin';
export const dynamic='force-dynamic';
export default async function Page(){if(!await isAdmin())redirect('/dashboard');return <main className="shell section-space grid gap-4"><Link className="action w-fit" href="/dashboard">← Главное меню</Link><CoachAccessAdmin/></main>;}
