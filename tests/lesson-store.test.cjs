const test=require('node:test'); const assert=require('node:assert/strict');
const {newLesson,connectLesson,getLesson,launchLessonRound,answerLesson,finishLessonRound}=require('../.test-build/lib/lesson-store.js');
const {START_FEN}=require('../.test-build/lib/chess.js');
function mock(key,fn){return async()=>{const previous={...process.env},old=global.fetch,rows=new Map(),calls=[];process.env.NEXT_PUBLIC_SUPABASE_URL='https://example.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY=key;global.fetch=async(url,opts)=>{const u=new URL(url);calls.push({u,opts});assert.equal(opts.headers.apikey,key);assert.equal(opts.headers.Authorization,key.startsWith('eyJ')?`Bearer ${key}`:undefined);assert.equal(opts.cache,'no-store');const prefix=u.pathname;const id=u.searchParams.get('id')?.slice(3);const k=prefix+'/'+id;let result=[];if(opts.method==='GET'){if(rows.has(k))result=[structuredClone(rows.get(k))];}else if(opts.method==='POST'){const row=JSON.parse(opts.body),target=prefix+'/'+row.id;if(!rows.has(target)){rows.set(target,row);result=[row];}}else if(opts.method==='PATCH'){const row=rows.get(k);if(row&&u.searchParams.get('revision')===`eq.${row.revision}`){Object.assign(row,JSON.parse(opts.body));result=[row];}}return Response.json(result);};try{await fn(calls,rows);}finally{global.fetch=old;for(const k of ['NEXT_PUBLIC_SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY']){if(previous[k]===undefined)delete process.env[k];else process.env[k]=previous[k];}}};}
test('concurrent joins and answers persist; student cannot see solutions before close',mock('sb_secret_fake',async()=>{
 const {code}=await newLesson('Тактика'); const [a,b]=await Promise.all([connectLesson(code,'А'),connectLesson(code,'Б')]);
 const {round}=await launchLessonRound(code,{id:'r1',prompt:'Найди ход',fen:START_FEN,solutions:['e2e4'],durationSeconds:30});
 assert.equal((await getLesson(code,false,a.token)).round.solutions,undefined);
 await Promise.all([answerLesson(code,a.token,round.id,'e2e4'),answerLesson(code,b.token,round.id,'d2d4')]);
 assert.deepEqual((await getLesson(code,true)).counts,{joined:2,correct:1,incorrect:1,waiting:0});
 await assert.rejects(answerLesson(code,a.token,round.id,'e2e4'),/Ответ уже/);
 await assert.rejects(getLesson(code,false,'a'.repeat(64)),/подключение/);
 await finishLessonRound(code,round.id); assert.equal((await getLesson(code,false,a.token)).round.result.correct,true);
}));
