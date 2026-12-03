const {test}=require('node:test');const assert=require('node:assert/strict');const {startDemo,demoActive,demoReport}=require('../.test-build/lib/demo-plan.js');
test('demo expires after 30 days; cancellation is inactive',()=>{const p=startDemo(10);assert(demoActive(p,11));assert(!demoActive(p,p.expiresAt));assert(!demoActive(undefined,11));});
test('report uses only recorded assessments',()=>{const r=demoReport([{skill:0,score:40},{skill:0,score:65},{skill:1,score:90}]);assert.equal(r[0].delta,25);assert.equal(r[1].delta,null);assert.equal(r[2].first,null);});
