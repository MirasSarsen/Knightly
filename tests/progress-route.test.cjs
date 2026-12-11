const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

// Exercise the real GET handler with fake sessions/storage, not a live Supabase project.
function handler({admin=false, hash=null} = {}) {
  let reads=0;
  const student={id:'s1',name:'Student',group:'A',rating:1000,desc:'Private note'};
  const state={payments:{price:6000,orders:[],access:{s1:{expiresAt:Date.now()+86400000}}},passports:[{studentId:'s1',accessHash:'hash1',assessments:[]}],competitions:[]};
  const mocks={'@/lib/premium-policy':require('../.test-build/lib/premium-policy.js'),
    '@/lib/auth':{isAdmin:async()=>admin},
    '@/lib/store':{readAcademy:async()=>{reads++;return {students:[student,{id:'s2',name:'Other student'}]};}},
    '@/lib/progress-store':{currentHash:async()=>hash,getProgress:async()=>{reads++;return state;}},
    '@/lib/progress':require('../.test-build/lib/progress.js'),
    '@/lib/competition':require('../.test-build/lib/competition.js'),
    '@/lib/manual-payments':require('../.test-build/lib/manual-payments.js'),
    '@/lib/demo-plan':require('../.test-build/lib/demo-plan.js'),
  };
  const source=fs.readFileSync(path.join(__dirname,'../app/api/academy-progress/route.ts'),'utf8');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const mod={exports:{}};
  new Function('require','module','exports',js)(id=>{if(!(id in mocks))throw Error('Unexpected import '+id);return mocks[id];},mod,mod.exports);
  return {GET:mod.exports.GET,reads:()=>reads,state,student};
}
const req=role=>new Request('https://example.test/api/academy-progress?role='+role);
test('anonymous passport view requires no private database read',async()=>{
  const h=handler();const response=await h.GET(req('student'));assert.equal(response.status,200);assert.deepEqual(await response.json(),{admin:false,student:null});assert.equal(h.reads(),0);
});
test('coach data requires an admin session',async()=>{
  const h=handler({hash:'hash1'});assert.equal((await h.GET(req('coach'))).status,401);assert.equal(h.reads(),0);
});
test('student view stays private even with an admin session in the same browser',async()=>{
  const h=handler({admin:true,hash:'hash1'});const response=await h.GET(req('student'));const data=await response.json();assert.equal(data.admin,false);assert.equal(data.student.id,'s1');assert.equal(data.student.desc,undefined);assert.equal(data.students,undefined);assert.equal(data.passports,undefined);assert(!JSON.stringify(data).includes('hash1'));assert(!JSON.stringify(data).includes('Other student'));assert.equal(response.headers.get('cache-control'),'private, no-store');
  const coach=await (await h.GET(req('coach'))).json();assert.equal(coach.admin,true);assert.equal(coach.students.length,2);assert(!JSON.stringify(coach).includes('hash1'));
});

test('checkout reveals no private passport data until confirmed access; revoked and pending return to checkout',async()=>{const h=handler({hash:'hash1'});delete h.state.payments.access.s1;let d=await (await h.GET(req('student'))).json();assert.equal(d.student,null);assert.equal(d.checkout.pendingVerification,false);for(const k of ['ratings','history','badges','competitionStats'])assert.equal(d[k],undefined);assert.equal(d.subscription.active,false);h.state.payments.access.s1={expiresAt:Date.now()+86400000};d=await (await h.GET(req('student'))).json();assert.equal(d.student.id,'s1');assert(d.ratings);h.student.pendingVerification=true;d=await (await h.GET(req('student'))).json();assert.equal(d.student,null);assert.equal(d.checkout.pendingVerification,true);h.student.pendingVerification=false;h.state.payments.access.s1.expiresAt=Date.now()-1;d=await (await h.GET(req('student'))).json();assert.equal(d.student,null);assert.equal(d.subscription.active,false);});
