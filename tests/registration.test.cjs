const {test}=require('node:test');
const assert=require('node:assert/strict');
const {registrationFields,chessRanks}=require('../.test-build/lib/registration.js');
const today=new Date('2026-12-11T12:00:00Z');
const base={fullName:' Test User ',contact:'+7 (777) 123-45-67',birthDate:'2014-12-12',rank:'Мастер',trainerId:'t1',consent:true};
test('registration saves exact rank, normalized phone, birthday, trainer and consent',()=>{const x=registrationFields(base,today);assert.equal(x.rank,'Мастер');assert.equal(x.contact,'+77771234567');assert.equal(x.age,'11');assert.equal(x.trainerId,'t1');assert.equal(x.fullName,'Test User');assert.equal(x.consentAt,today.toISOString());assert.equal(x.experience,x.rank);});
test('only configured rank names accepted; no abbreviated KMS or MS',()=>{for(const rank of chessRanks)assert.equal(registrationFields({...base,rank},today).rank,rank);for(const rank of ['КМС','МС','МСМК','',null])assert.throws(()=>registrationFields({...base,rank},today));});
test('reject malformed phone, nonexistent/future dates and missing consent',()=>{for(const patch of [{contact:'abc'},{birthDate:'2014-02-30'},{birthDate:'2027-01-01'},{birthDate:'2025-01-01'},{consent:false},{consent:'true'},{fullName:''},{trainerId:123}])assert.throws(()=>registrationFields({...base,...patch},today));});
