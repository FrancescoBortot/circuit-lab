const{test}=require('node:test'),assert=require('node:assert/strict'),M=require('../free-model.js'),P=require('../parameter-study.js');
test('parameter sweep follows an independent divider equation without altering the original',()=>{const d=M.example('rc');Object.assign(d.components.find(c=>c.type==='C'),{type:'R',value:10000});d.components[0].wave.dc=5;const snapshot=M.serialize(d),s={...P.defaults(d),metric:'op',start:1000,stop:20000,count:9},r=P.run(d,s);assert.equal(r.failed,0);for(const t of r.trials)assert.ok(Math.abs(t.value-5*10000/(t.parameters[0]+10000))<1e-10);assert.equal(M.serialize(d),snapshot);});
test('seeded Monte Carlo is exactly reproducible and correlated resistors retain their ratio',()=>{const d=M.example('rc');Object.assign(d.components.find(c=>c.type==='C'),{type:'R',value:10000});d.components[0].wave.dc=5;const s={...P.defaults(d),mode:'montecarlo',metric:'op',distribution:'normal',rho:1,seed:0,count:40,parameters:[{component:'R1',field:'value',relative:.1},{component:'C1',field:'value',relative:.1}]},a=P.run(d,s),b=P.run(d,s);assert.deepEqual(a,b);assert.ok(a.trials.every(t=>Math.abs(t.value-2.5)<1e-12));s.seed=1;assert.notEqual(P.run(d,s).trials[0].parameters[0],a.trials[0].parameters[0]);});
test('invalid draws are recorded without replacement and statistics exclude failures explicitly',()=>{const d=M.example('rc'),s={...P.defaults(d),mode:'montecarlo',metric:'op',distribution:'normal',count:100,parameters:[{component:'R1',field:'value',relative:1}]},r=P.run(d,s);assert.ok(r.failed>0);assert.equal(r.successful+r.failed,100);assert.equal(r.stats.count,r.successful);assert.ok(r.trials.some(t=>t.error));assert.match(P.csv(r),/errore/);assert.throws(()=>P.run(d,{...s,parameters:[{component:'R1',field:'__proto__',relative:.1}]}),/validi/);});
test('RC time constant and adaptive measurements use the actual topology and requested sample time',()=>{const d=M.example('rc'),s={...P.defaults(d),metric:'tau',count:3};const r=P.run(d,s);assert.equal(r.failed,0);for(const t of r.trials)assert.ok(Math.abs(t.value-t.parameters[0]*1e-7)<1e-12);d.settings.integration='adaptive';Object.assign(s,{metric:'time',at:.001234});const a=P.run(d,s);assert.equal(a.failed,0);for(const t of a.trials)assert.ok(Math.abs(t.value-5*(1-Math.exp(-s.at/(t.parameters[0]*1e-7))))<.0001);});

test('a nominal list uses every listed value in order and preserves the source circuit',()=>{
  const circuit=M.example('rc'),s=P.defaults(circuit),before=JSON.stringify(circuit);
  const component=circuit.components.find(c=>c.type==='R').id;
  Object.assign(s,{mode:'list',metric:'tau',count:3,values:[4700,22000,10000],parameters:[{component,field:'value',relative:.05}]});
  const result=P.run(circuit,s);
  const capacitance=circuit.components.find(c=>c.type==='C').value;
  assert.equal(result.successful,3);
  assert.deepEqual(result.trials.map(t=>t.parameters[0]),s.values);
  result.trials.forEach((trial,i)=>assert.ok(Math.abs(trial.value-s.values[i]*capacitance)<1e-12));
  assert.equal(JSON.stringify(circuit),before);
  assert.throws(()=>P.run(circuit,{...s,values:[10,10,20]}),/non validi/);
});
