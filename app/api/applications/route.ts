import {mutate,validateApplication} from '@/lib/store';
import {sameOrigin} from '@/lib/auth';
import {registrationErrors} from '@/lib/registration';
export const runtime='nodejs';
export async function POST(req:Request){
 if(!sameOrigin(req))return Response.json({error:'Недопустимый источник запроса'},{status:403});
 try{
  const raw=await req.text();if(raw.length>5000)return Response.json({error:'Слишком длинная заявка'},{status:413});
  const body=JSON.parse(raw);if(!body||typeof body!=='object'||Array.isArray(body))throw Error('Проверьте заполнение полей');
  const item=validateApplication(body);
  await mutate(db=>{
   if(db.applications.length>=5000)throw Error('Приём заявок временно приостановлен');
   const trainer=item.trainerId?db.trainers.find(t=>t.id===item.trainerId):undefined;
   if(item.trainerId&&!trainer)throw Error('Выбранный тренер недоступен');
   db.applications.unshift({...item,trainerName:trainer?.name});
  });
  return Response.json({ok:true},{status:201});
 }catch(e){const known:readonly string[]=[...registrationErrors,'Приём заявок временно приостановлен'];return Response.json({error:e instanceof Error&&known.includes(e.message)?e.message:'Не удалось сохранить заявку'},{status:400});}
}
