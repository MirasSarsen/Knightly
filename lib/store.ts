import {cloudEnabled,cloudRead,cloudInsert,cloudCAS} from './cloud-store';
import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import students from '../data/students.json';
import schedule from '../data/schedule.json';
import tournaments from '../data/tournaments.json';
import type {Academy,Collection} from './academy';
const dir=process.env.KNIGHTLY_DATA_DIR||join(process.cwd(),'storage');const path=join(dir,'academy.json');
export function seed():Academy{return {students:students.students.map((s,i)=>({id:`student-${i}`,name:s.name,desc:s.desc,group:'Не указана',rating:0})),trainers:[{id:'trainer-0',name:'Гроссмейстер Гросс Гроссович',specialty:'Турнирная подготовка',desc:'Демонстрационная карточка из старого сайта.'},{id:'trainer-1',name:'Стратегия Сильная Позиция',specialty:'Дети и подростки',desc:'Демонстрационная карточка из старого сайта.'}],schedule:schedule.list.map((s,i)=>({...s,id:`lesson-${i}`})),tournaments:tournaments.list.map((s,i)=>({...s,id:`tournament-${i}`,date:i===0?'2025-05-25':'2025-06-01'})),tasks:[],applications:[]};}
async function readLocalAcademy():Promise<Academy>{try{return JSON.parse(await readFile(path,'utf8'));}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return seed();throw e;}}
export async function readAcademy():Promise<Academy>{
 if(cloudEnabled())return (await cloudRead<Academy>('knightly_academy','main'))?.state??seed();
 return readLocalAcademy();
}
async function mutateCloud<T>(fn:(db:Academy)=>T):Promise<T>{
 for(let i=0;i<6;i++){
  const row=await cloudRead<Academy>('knightly_academy','main');
  const db=row?.state??seed();const out=fn(db);
  const saved=row?await cloudCAS('knightly_academy','main',row.revision,db):await cloudInsert('knightly_academy','main',db);
  if(saved)return out;
 }
 throw Error('Данные изменились одновременно. Повторите операцию.');
}
let queue:Promise<unknown>=Promise.resolve();
export function mutate<T>(fn:(db:Academy)=>T):Promise<T>{if(cloudEnabled())return mutateCloud(fn);const result=queue.then(async()=>{const db=await readLocalAcademy();const out=fn(db);await mkdir(dir,{recursive:true});const tmp=path+'.'+randomUUID()+'.tmp';await writeFile(tmp,JSON.stringify(db,null,2),{mode:0o600});await rename(tmp,path);return out;});queue=result.catch(()=>{});return result;}
const str=(v:unknown,max=250,required=true)=>{if(typeof v!=='string'||v.trim().length>max||(required&&!v.trim()))throw Error('Проверьте заполнение полей');return v.trim();};
export function validateItem(collection:Collection,data:Record<string,unknown>,id:string){switch(collection){case 'students':{const rating=Number(data.rating);if(!Number.isInteger(rating)||rating<0||rating>3500)throw Error('Рейтинг от 0 до 3500');return{id,name:str(data.name),group:str(data.group),rating,desc:str(data.desc,1000,false)};}case 'trainers':return{id,name:str(data.name),specialty:str(data.specialty),desc:str(data.desc,1000,false)};case 'schedule':{const time=str(data.time);if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Некорректное время');return{id,day:str(data.day),time,label:str(data.label)};}case 'tournaments':{const date=str(data.date);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('Некорректная дата');return{id,name:str(data.name),date,level:str(data.level),location:str(data.location),format:str(data.format,100,false)};}case 'tasks':{const due=str(data.due);if(!/^\d{4}-\d{2}-\d{2}$/.test(due)||Number.isNaN(Date.parse(due))||new Date(due).toISOString().slice(0,10)!==due)throw Error('Некорректная дата');return{id,title:str(data.title),group:str(data.group),due,description:str(data.description,2000,false),done:data.done===true};}}}
export function validateApplication(data:Record<string,unknown>){const age=str(data.age??'',3,false);if(age&&(!/^\d+$/.test(age)||Number(age)<3||Number(age)>120))throw Error('Некорректный возраст');return {id:randomUUID(),fullName:str(data.fullName,120),contact:str(data.contact,200),age,experience:str(data.experience??'',500,false),createdAt:new Date().toISOString(),status:'new' as const};}
