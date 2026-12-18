// Server-only PostgREST adapter. Never import this module into a client component.
type Table='knightly_academy'|'knightly_rooms'|'knightly_lessons'|'knightly_progress';
type Row<T>={id:string;revision:number;state:T};
export function cloudEnabled(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(url&&key)return true;
 if(url||key||process.env.VERCEL==='1')throw Error('Настройте URL и серверный ключ Supabase.');
 return false;
}
export class CloudError extends Error{constructor(public status:number){super('Хранилище Supabase недоступно. Проверьте настройки и schema.sql.');}}
async function call<T>(table:Table,query:Record<string,string>,method='GET',body?:object,prefer?:string):Promise<T>{
 const base=process.env.NEXT_PUBLIC_SUPABASE_URL!,key=process.env.SUPABASE_SERVICE_ROLE_KEY!;
 const url=new URL(`/rest/v1/${table}`,base);for(const [k,v] of Object.entries(query))url.searchParams.set(k,v);
 const headers:Record<string,string>={apikey:key,Accept:'application/json'};
 // Legacy JWT service_role needs Authorization; opaque sb_secret keys use apikey only.
 if(key.startsWith('eyJ'))headers.Authorization=`Bearer ${key}`;
 if(body)headers['Content-Type']='application/json';if(prefer)headers.Prefer=prefer;
 const res=await fetch(url,{method,headers,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!res.ok){console.error('Supabase storage request failed:',table,method,res.status);throw new CloudError(res.status);}
 return await res.json() as T;
}
export async function cloudRead<T>(table:Table,id:string):Promise<Row<T>|null>{const rows=await call<Row<T>[]>(table,{id:`eq.${id}`,select:'id,revision,state'});return rows[0]??null;}
export async function cloudInsert<T extends object>(table:Table,id:string,state:T,revision=0){const rows=await call<Row<T>[]>(table,{on_conflict:'id'},'POST',{id,revision,state},'resolution=ignore-duplicates,return=representation');return rows.length===1;}
export async function cloudCAS<T extends object>(table:Table,id:string,revision:number,state:T){const rows=await call<Row<T>[]>(table,{id:`eq.${id}`,revision:`eq.${revision}`},'PATCH',{revision:revision+1,state},'return=representation');return rows.length===1;}

// Account ids originate from the authenticated passport, not a request parameter.
export async function cloudMemberRooms<T>(id:string):Promise<T[]>{
 const rows=await Promise.all(['w','b'].map(color=>call<{state:T}[]>('knightly_rooms',{[`state->members->>${color}`]:`eq.${id}`,select:'state',order:'state->>updatedAt.desc',limit:'50'})));return rows.flat().map(r=>r.state);
}
