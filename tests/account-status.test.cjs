const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const ts=require('typescript');
function setup(){
 let studentHash=null,coachHash=null,admin=false,failed=false,reads=0;
 const db={students:[{id:'s1',name:'Student',phone:'private-phone'}],trainers:[{id:'c1',name:'Coach',phone:'private-phone'}]};
 const p={passports:[{studentId:'s1',accessHash:'student-hash',assessments:[{note:'private-note'}]}],coaches:[{trainerId:'c1',accessHash:'coach-hash',studentIds:['s1']}]};
 const mocks={'@/lib/auth':{isAdmin:async()=>admin},'@/lib/progress-store':{currentHash:async()=>studentHash,getProgress:async()=>{reads++;if(failed)throw Error('offline');return p;}},'@/lib/coach-session':{currentCoachHash:async()=>coachHash},'@/lib/coach-access':{findCoach:(p,h)=>p.coaches.find(c=>c.accessHash===h)},'@/lib/store':{readAcademy:async()=>db}};
 const code=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../app/api/account-status/route.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const mod={exports:{}};new Function('require','module','exports',code)(id=>mocks[id],mod,mod.exports);
 return {get:mod.exports.GET,db,p,reads:()=>reads,student:v=>studentHash=v,coach:v=>coachHash=v,admin:v=>admin=v,fail:()=>failed=true};
}
test('guest status does not read private storage',async()=>{const h=setup();const r=await h.get();assert.deepEqual(await r.json(),{student:null,coach:null,admin:false});assert.equal(h.reads(),0);assert.equal(r.headers.get('cache-control'),'private, no-store');});
test('only verified identities and names, no private data',async()=>{const h=setup();h.student('student-hash');h.coach('coach-hash');h.admin(true);assert.deepEqual(await (await h.get()).json(),{student:{name:'Student'},coach:{name:'Coach'},admin:true});});
test('revoked or deleted accounts do not appear signed in',async()=>{const h=setup();h.student('wrong');h.coach('coach-hash');h.db.trainers=[];assert.deepEqual(await (await h.get()).json(),{student:null,coach:null,admin:false});});
test('storage outage is not reported as guest',async()=>{const h=setup();h.student('student-hash');h.fail();assert.equal((await h.get()).status,503);});
