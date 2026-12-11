import {cloudEnabled,cloudRead,cloudInsert,cloudCAS} from './cloud-store';
import {initialSocial,type Social} from './league';
// Separate row: chat writes do not contend with passports, subscriptions or payments.
const table='knightly_progress' as const,id='league-social-v1';
export async function readSocial(){if(!cloudEnabled())throw Error('Хранилище недоступно');return (await cloudRead<Social>(table,id))?.state??initialSocial();}
export async function changeSocial<T>(fn:(s:Social)=>T):Promise<T>{if(!cloudEnabled())throw Error('Хранилище недоступно');for(let i=0;i<8;i++){const row=await cloudRead<Social>(table,id);const s=row?.state??initialSocial(),value=fn(s);if(row?await cloudCAS(table,id,row.revision,s):await cloudInsert(table,id,s))return value;}throw Error('Повторите попытку');}
