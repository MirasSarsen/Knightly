import {isAdmin} from '@/lib/auth';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import ProgressClient from '@/components/progress/ProgressClient';
export const dynamic='force-dynamic';
export default async function Page(){if(!await isAdmin())redirect('/dashboard');return <><div className="shell pt-5"><Link className="action" href="/dashboard">← Админка</Link></div><ProgressClient coach/></>;}
