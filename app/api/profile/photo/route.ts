import {sameOrigin} from '@/lib/auth';
import {currentHash,getProgress} from '@/lib/progress-store';
import {studentMembership} from '@/lib/premium-policy';
import {readAcademy} from '@/lib/store';
import {cleanPhoto,getPhoto,savePhoto} from '@/lib/profile-store';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
async function owner(){const hash=await currentHash();if(!hash)return null;const [p,db]=await Promise.all([getProgress(),readAcademy()]);const member=studentMembership(db,p,hash,Date.now());return member?.allowed?member.student.id:null;}
export async function GET(){try{const id=await owner();if(!id)return new Response(null,{status:401,headers});const photo=await getPhoto(id);return photo?new Response(new Uint8Array(Buffer.from(photo,'base64')),{headers:{...headers,'Content-Type':'image/jpeg'}}):new Response(null,{status:404,headers});}catch{return new Response(null,{status:503,headers});}}
export async function POST(req:Request){if(!sameOrigin(req))return Response.json({error:'Недопустимый источник'},{status:403,headers});try{const id=await owner();if(!id)return Response.json({error:'Войдите в паспорт'},{status:401,headers});const raw=await req.text();if(raw.length>520000)return Response.json({error:'Слишком большой запрос'},{status:413,headers});const b=JSON.parse(raw);if(!b||!Object.hasOwn(b,'photo'))throw Error('Укажите фотографию');await savePhoto(id,await cleanPhoto(b.photo));return Response.json({ok:true},{headers});}catch(e){return Response.json({error:e instanceof Error?e.message:'Не удалось сохранить фото'},{status:400,headers});}}
