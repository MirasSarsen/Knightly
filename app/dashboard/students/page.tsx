import {configured,isAdmin} from '@/lib/auth';
import {readAcademy} from '@/lib/store';
import Dashboard from '@/components/academy/Dashboard';
import AdminLogin from '@/components/academy/AdminLogin';
export const dynamic='force-dynamic';
export default async function Page(){return await isAdmin()?<Dashboard initial={await readAcademy()} initialTab="students"/>:<AdminLogin configured={configured()}/>;}
