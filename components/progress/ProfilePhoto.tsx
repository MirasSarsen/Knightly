'use client';
import Image from 'next/image';
import {useState} from 'react';
import {preparePhoto} from '@/lib/photo-client';
export default function ProfilePhoto(){const [version,setVersion]=useState(0),[missing,setMissing]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function update(file:File|null){setBusy(true);setError('');try{const photo=file?await preparePhoto(file):null;const r=await fetch('/api/profile/photo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({photo})});if(!r.ok)throw Error((await r.json()).error);setMissing(!photo);setVersion(v=>v+1);}catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить фото');}finally{setBusy(false);}}
 return <div className="grid gap-2 mb-4 max-w-sm">{missing?<div className="avatar w-24 h-24 text-3xl">♙</div>:<Image unoptimized width={112} height={112} key={version} src={`/api/profile/photo?v=${version}`} alt="Фото шахматиста" className="w-24 h-24 object-cover rounded-full" onError={()=>setMissing(true)}/>}<label>Изменить фотографию<input className="field mt-2" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void update(f);e.target.value='';}}/></label>{!missing&&<button className="action" type="button" disabled={busy} onClick={()=>void update(null)}>Удалить фото</button>}{error&&<p role="alert" className="error">{error}</p>}<p className="muted text-sm">Фото видите только вы. Для изменения имени, телефона, даты рождения или разряда обратитесь в академию.</p></div>;
}
