import {cloudEnabled,cloudRead,cloudInsert} from './cloud-store';
import {seed} from './store';
import {initialProgress,type Progress} from './progress';
import type {Academy} from './academy';
import {registerStudent} from './self-registration';
import {paymentLink} from './manual-payments';
import sharp from 'sharp';
export async function cleanPhoto(value:unknown):Promise<string|null>{
 if(value===null||value===undefined||value==='')return null;
 if(typeof value!=='string'||value.length>500000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Выберите фотографию JPG, PNG или WebP.');
 try{
  const bytes=Buffer.from(value.slice(value.indexOf(',')+1),'base64');
  const image=sharp(bytes,{limitInputPixels:4000000,failOn:'error'});
  const info=await image.metadata();if(!['jpeg','png','webp'].includes(info.format??'')||(info.pages??1)>1)throw Error('format');
  const result=await image.rotate().resize(320,320,{fit:'cover'}).flatten({background:'#ffffff'}).jpeg({quality:75}).toBuffer();
  const base64=result.toString('base64');if(base64.length>120000)throw Error('size');return base64;
 }catch{throw Error('Не удалось обработать фотографию. Выберите другой файл.');}
}
async function rest(path:string,method='GET',body?:object){
 if(!cloudEnabled())throw Error('Подключите Supabase');
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY!;
 const headers:Record<string,string>={apikey:key,Accept:'application/json'};
 if(key.startsWith('eyJ'))headers.Authorization=`Bearer ${key}`;
 if(body)headers['Content-Type']='application/json';
 if(method==='POST'&&!path.startsWith('rpc/'))headers.Prefer='resolution=merge-duplicates,return=minimal';
 const r=await fetch(new URL(`/rest/v1/${path}`,process.env.NEXT_PUBLIC_SUPABASE_URL!),{method,headers,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!r.ok){console.error('Profile storage error',r.status);throw Error('Хранилище профилей недоступно. Обратитесь в академию.');}
 if(r.status===204||r.status===201)return null;
 return await r.json();
}
export async function createStudent(body:Record<string,unknown>,id:string,hash:string,photo:string|null){
 if(!cloudEnabled())throw Error('Регистрация недоступна');
 for(let i=0;i<6;i++){
  const a=await cloudRead<Academy>('knightly_academy','main'),p=await cloudRead<Progress>('knightly_progress','main');
  if(!a||!p){if(!a)await cloudInsert('knightly_academy','main',seed());if(!p)await cloudInsert('knightly_progress','main',initialProgress());continue;}
  registerStudent(a.state,p.state,body,id,hash,new Date(),!!paymentLink(process.env.KASPI_PAYMENT_URL));
  const ok=await rest('rpc/knightly_register_atomic','POST',{a_revision:a.revision,p_revision:p.revision,a_state:a.state,p_state:p.state,photo_id:id,photo_jpeg:photo});
  if(ok===true)return;
 }
 throw Error('Данные обновляются. Повторите попытку.');
}
export async function getPhoto(id:string):Promise<string|null>{const q=new URLSearchParams({student_id:`eq.${id}`,select:'jpeg'});const rows=await rest(`knightly_profile_photos?${q}`);return rows?.[0]?.jpeg??null;}
export async function savePhoto(id:string,jpeg:string|null){if(jpeg===null){const q=new URLSearchParams({student_id:`eq.${id}`});await rest(`knightly_profile_photos?${q}`,'DELETE');}else await rest('knightly_profile_photos?on_conflict=student_id','POST',{student_id:id,jpeg,updated_at:new Date().toISOString()});}
