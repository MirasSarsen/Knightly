import {isAdmin} from './auth';
import {currentHash,getProgress} from './progress-store';
import {currentCoachHash} from './coach-session';
import {readAcademy} from './store';
import {decidePremium,type PremiumStatus} from './premium-policy';
export async function premiumAccess():Promise<PremiumStatus>{
 try{
  const [student,coach,admin]=await Promise.all([currentHash(),currentCoachHash(),isAdmin()]);
  const [db,p]=await Promise.all([readAcademy(),getProgress()]);
  return decidePremium(db,p,student,coach,admin,Date.now());
 }catch(e){console.error('Premium access unavailable',e);return {allowed:false,role:'guest',expiresAt:null,price:null,pending:false,unavailable:true};}
}
export async function premiumDenial():Promise<Response|null>{
 const s=await premiumAccess();
 if(s.allowed)return null;
 return Response.json({error:s.unavailable?'Проверка подписки временно недоступна':s.pending?'Сначала подтвердите профиль в академии':'Требуется действующая подписка Академия Плюс'},{status:s.unavailable?503:403,headers:{'Cache-Control':'private, no-store'}});
}
