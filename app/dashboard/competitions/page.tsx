import {isAdmin} from '@/lib/auth';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import CompetitionClient from '@/components/progress/CompetitionClient';
export const dynamic='force-dynamic';
export default async function Page(){if(!await isAdmin())redirect('/dashboard');return <><div className="shell pt-5"><Link className="action" href="/dashboard">← Главное меню</Link></div><CompetitionClient coach/></>;}
