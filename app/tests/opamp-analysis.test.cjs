const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../opamp-analysis.js'),M=require('../free-model.js'),L=require('../lab-model.js'),F=require('../local-projects.js');
const close=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);
const point=(mode,output,phase)=>({mode,frequency:1000,input:1,output,phase,uInput:.002,uOutput:.005,uPhase:.05});
const study=()=>({version:1,name:'Prova',raw:A.demo(),delimiter:';',decimal:'.',g0:4.7,plot:'vtc',plotFrequency:null,points:A.parse(A.demo()),stamp:'free-test'});
test('amplifier CSV preserves all modes, original amplitudes and standard uncertainties',()=>{const p=A.parse(A.demo()),r=A.analyze(p,{g0:4.7});assert.equal(p.length,21);close(r.rows[0].gain,4.7);close(r.rows[0].uGain,Math.hypot(.005,4.7*.002));assert.ok(r.cutoff.frequency>600000&&r.cutoff.frequency<800000);assert.ok(r.rows.find(p=>p.mode==='vtc'&&p.input===0).gain===null);});
test('CMRR from direct differential/common observations uses matching frequencies and declared amplitudes',()=>{const r=A.analyze([point('differential',4.705,0),point('common',.01,0)]),c=r.cmrr[0];close(c.value,20*Math.log10(470.5));const ud=Math.hypot(.005,4.705*.002),uc=Math.hypot(.005,.01*.002);close(c.uValue,20/Math.LN10*Math.hypot(ud/4.705,uc/.01));assert.equal(A.analyze([{...point('differential',4.705,0),frequency:999},point('common',.01,0)]).cmrr.length,0);});
test('A1/A2 reconstruction uses complex signs, not the difference of unsigned magnitudes',()=>{const a=point('v1',4.7,-180),b=point('v2',4.71,0),c=A.analyze([a,b]).cmrr[0];close(c.ad,4.705);close(c.ac,.01);close(c.value,20*Math.log10(470.5));assert.ok(c.uValue>0);const missing={...a};delete missing.phase;delete missing.uPhase;const r=A.analyze([missing,b]);assert.equal(r.cmrr.length,0);assert.match(r.warnings.join(' '),/fasi/);});
test('zero common mode and duplicate observations do not create a misleading infinite CMRR',()=>{for(const points of [[point('common',0,0),point('differential',4.7,0)],[point('v1',4.7,-180),point('v2',4.7,0)]]){const r=A.analyze(points);assert.equal(r.cmrr[0].value,null);assert.ok(r.warnings.length);}const r=A.analyze([point('common',.01,0),point('common',.02,0),point('differential',4.7,0)]);assert.equal(r.cmrr.length,0);});
test('uncertainties may be missing without inventing precision; partial pairs and invalid CSV are rejected',()=>{const p=point('common',.01,0);delete p.uInput;delete p.uOutput;assert.equal(A.analyze([p]).rows[0].uGain,null);delete p.phase;assert.throws(()=>A.validatePoints([p]),/fase/);assert.throws(()=>A.parse(A.demo().replace('frequency_Hz','frequency_kHz')),/intestazioni/);assert.throws(()=>A.parse(A.demo(),{delimiter:',',decimal:','}),/ambiguo/);const q=point('v1',1,0);q.uOutput=-1;assert.throws(()=>A.validatePoints([q]),/incertezza/);});
test('amplifier study survives both project formats and canonical transfer without replacing RC data',()=>{const s=study(),d=M.example('inverting');d.opampStudy=s;assert.deepEqual(M.parse(M.serialize(d)).opampStudy,s);const guided={name:'Prova',experiment:'inverting',analysis:'time',circuits:{inverting:L.defaults('inverting')},layouts:{},opampStudy:s};assert.deepEqual(L.parse(L.serialize(guided)).opampStudy,s);assert.deepEqual(L.circuit(guided).opampStudy,s);F.checkStudyUpdate(M.serialize(d),'opampStudy',s);assert.throws(()=>F.checkStudyUpdate(M.serialize(d),'opampStudy',{...s,raw:'x'.repeat(200001)}),/operazionali/);});
test('derived observation export uses named SI columns and preserves blank unknown values',()=>{const r=A.analyze(A.parse(A.demo()));const rows=require('../rc-analysis.js').rows(A.csv(r),',').rows;assert.equal(rows.length,22);assert.ok(rows.every(row=>row.length===14));assert.equal(rows[0][2],'Vin_Vpp');assert.equal(Number(rows[1][2]),1);});

test('small signal comparisons use the actual network and declared excitation, without fabricating missing sources',()=>{const d=M.example('difference'),r=A.compare(A.analyze([point('v1',4.7,-180),point('v2',4.71,0),point('common',.01,0)]),d,M);close(r.rows[0].modelGain,L.response(L.defaults('difference'),1000,'v1').magnitude);close(r.rows[2].modelGain,0);close(r.rows[0].residualGain,r.rows[0].gain-r.rows[0].modelGain);const absent=A.compare(A.analyze([point('v2',4.7,0)]),M.example('inverting'),M);assert.equal(absent.rows[0].modelGain,undefined);assert.match(absent.comparisonNotice,/Alcuni confronti/);});

test('amplifier comparison phases are relative to the declared input, regardless of a project AC phase',()=>{const d=M.example('inverting');d.settings.acPhases={V1:90};const r=A.compare(A.analyze([point('v1',4.7,-180)]),d,M);assert.ok(r.rows[0].modelPhase<-180&&r.rows[0].modelPhase>-181);});

test('saturated Bode keeps the DC prediction and a selectable linear reference',()=>{
  const d=M.example('inverting');
  d.components.find(c=>c.id==='V1').wave.dc=5;
  const r=A.compare(A.analyze([point('bandwidth',4.7,-180)]),d,M);
  const [row]=r.rows;
  assert.equal(A.prediction(row).gain,0);
  close(A.prediction(row,'linear').gain,4.7,.001);
  assert.match(r.warnings.join(' '),/polarizzazione/i);
  assert.match(A.csv(r),/punto_di_lavoro/);
  assert.match(A.csv(r,'linear'),/riferimento_lineare/);
  d.opampStudy={...study(),modelReference:'linear'};
  assert.equal(M.parse(M.serialize(d)).opampStudy.modelReference,'linear');
});

test('omitting the reference leaves the cutoff blank while preserving measured gain and phase',()=>{
  const saved={...study(),g0:null};
  const result=A.analyze(saved.points,saved),withReference=A.analyze(saved.points,{g0:4.7});
  assert.equal(result.cutoff,null);
  assert.deepEqual(result.rows,withReference.rows);
  assert.deepEqual(result.cmrr,withReference.cmrr);
  const doc=M.example('inverting');doc.opampStudy=saved;
  assert.equal(M.parse(M.serialize(doc)).opampStudy.g0,null);
});
