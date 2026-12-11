const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const path=require('node:path');
const registration=require('../.test-build/lib/registration.js');
const valid={fullName:'Test User',contact:'+77771234567',birthDate:'2014-05-01',rank:'Мастер международного класса',trainerId:'t1',consent:true};
function setup(){const db={trainers:[{id:'t1',name:'Coach'}],applications:[]};const mocks={'@/lib/auth':{sameOrigin:r=>r.headers.get('origin')==='https://academy.test'},'@/lib/store':{validateApplication:d=>({...registration.registrationFields(d),id:'id',status:'new'}),mutate:async fn=>fn(db)},'@/lib/registration':registration};const source=fs.readFileSync(path.join(__dirname,'../app/api/applications/route.ts'),'utf8');const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const mod={exports:{}};new Function('require','module','exports',js)(id=>mocks[id],mod,mod.exports);return {db,post:(body,origin='https://academy.test')=>mod.exports.POST(new Request('https://academy.test/api/applications',{method:'POST',headers:{origin},body:JSON.stringify(body)}))};}
test('registration API accepts valid application and resolves trainer name server-side',async()=>{const h=setup();assert.equal((await h.post({...valid,trainerName:'Fake'})).status,201);assert.equal(h.db.applications[0].trainerName,'Coach');assert.equal(h.db.applications[0].rank,valid.rank);assert.equal(h.db.applications[0].status,'new');});
test('registration API rejects unknown trainer, incorrect rank, and cross-origin submission',async()=>{const h=setup();assert.equal((await h.post({...valid,trainerId:'fake'})).status,400);assert.equal((await h.post({...valid,rank:'Fake'})).status,400);assert.equal((await h.post(valid,'https://evil.test')).status,403);assert.equal(h.db.applications.length,0);});
