'use client';
import {useState} from 'react';
import Link from 'next/link';
import Logo from '@/components/layout/Logo';
import {chessRanks} from '@/lib/registration';
export default function RegistrationForm({trainers,initialTrainer,price}:{trainers:{id:string;name:string}[];initialTrainer:string;price:number|null}){
 const [submitted,setSubmitted]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError('');const form=new FormData(e.currentTarget);
  try{const r=await fetch('/api/applications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(form),consent:form.get('consent')==='on'})});const d=await r.json();if(!r.ok)throw Error(d.error||'Ошибка');setSubmitted(true);}catch(e){setError(e instanceof Error?e.message:'Не удалось отправить заявку');}finally{setBusy(false);}
 }
 return <main className="shell section-space academy-access"><section className="panel academy-access-panel registration-panel"><Logo/>{submitted?<><h1>Заявка отправлена</h1><p role="status">Администратор проверит заявку, создаст ваш паспорт и передаст код входа. После этого вы сможете оформить подписку через личный паспорт.</p><Link href="/passport" className="action primary">Войти в паспорт</Link></>:<><h1>Регистрация шахматиста</h1><p>Заполните заявку на шахматный паспорт. Данные ребёнка заполняет родитель или законный представитель.</p><form onSubmit={submit} className="registration-form">
 <label>Фамилия и имя<input className="field" name="fullName" autoComplete="name" required maxLength={120} placeholder="Фамилия Имя"/></label>
 <label>Мобильный телефон<input className="field" name="contact" type="tel" autoComplete="tel" required maxLength={32} placeholder="+7 777 123 45 67"/></label>
 <label>Дата рождения<input className="field" name="birthDate" type="date" required max={new Date().toISOString().slice(0,10)}/></label>
 <label>Шахматный разряд<select className="field" name="rank" defaultValue="" required><option value="" disabled>Выберите разряд</option>{chessRanks.map(r=><option key={r} value={r}>{r}</option>)}</select></label>
 <label>Тренер (необязательно)<select className="field" name="trainerId" defaultValue={initialTrainer}><option value="">Помогите выбрать тренера</option>{trainers.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label>
 <div className="panel registration-price"><strong>Шахматный паспорт</strong><span>{price===null?'Уточните стоимость в академии':`${price.toLocaleString('ru-RU')} ₸ / 30 дней`}</span><p>Оплата после выдачи кода паспорта. Без автоматических списаний.</p></div>
 <label className="registration-consent"><input name="consent" type="checkbox" required/><span>Согласен на обработку указанных данных для рассмотрения заявки. Если заявка касается ребёнка, подтверждаю, что являюсь его законным представителем.</span></label>
 {error&&<p className="error" role="alert">{error}</p>}<button className="action primary" disabled={busy}>{busy?'Отправляем…':'Отправить заявку'}</button></form><Link href="/login" className="action">Уже есть паспорт? Войти</Link></>}<Link href="/" className="action">На главную</Link></section></main>;
}
