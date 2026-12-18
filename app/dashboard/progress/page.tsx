import {isAdmin} from '@/lib/auth';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import ProgressClient from '@/components/progress/ProgressClient';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{student?:string}>}){if(!await isAdmin())redirect('/dashboard');const {student}=await searchParams;return <><div className="shell pt-5"><Link className="action" href="/dashboard">← Главное меню</Link></div><ProgressClient coach initialStudentId={typeof student==='string'?student:''}/></>;}
