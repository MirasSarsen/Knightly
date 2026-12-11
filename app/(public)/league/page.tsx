import Link from 'next/link';
import PublicDirectory from '@/components/academy/PublicDirectory';
import {isAdmin} from '@/lib/auth';
import {currentHash,getProgress} from '@/lib/progress-store';
import {readAcademy} from '@/lib/store';
export const dynamic='force-dynamic';
export default async function Page(){
 let allowed=await isAdmin();
 if(!allowed){const hash=await currentHash();if(hash){try{const progress=await getProgress();const pass=progress.passports.find(p=>p.accessHash===hash);if(pass){const db=await readAcademy();allowed=db.students.some(s=>s.id===pass.studentId&&!s.pendingVerification);}}catch{/* Fail closed on unavailable storage. */}}}
 if(!allowed)return <div className="shell section-space"><section className="panel registration-panel"><h1>Лига академии</h1><p>Список шахматистов доступен участникам академии. Войдите в свой шахматный паспорт.</p><Link href="/passport" className="action primary">Войти как ученик</Link><Link href="/register" className="action">Регистрация шахматиста</Link><Link href="/" className="action">На главную</Link></section></div>;
 return <PublicDirectory collection="students"/>;
}
