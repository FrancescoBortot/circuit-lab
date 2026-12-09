const {test}=require('node:test'),assert=require('node:assert/strict'),D=require('../comparison-data'),E=require('../experiment-comparison'),L=require('../lab-model'),M=require('../free-model'),C=require('../study-context');
const project=()=>({name:'Test',experiment:'rc',analysis:'time',circuits:{rc:L.defaults('rc')},layouts:{}});
test('personal CSV preserves raw input and explicit units, predictions and signed residuals',()=>{const doc=project(),p=doc.circuits.rc;p.instrument='ideal';p.wave1.kind='charge';p.wave1.level=5;const tau=p.R*p.C,raw='t_ms;v_mV;u_mV\n0;0;10\n'+tau*1000+';'+(5*(1-Math.exp(-1))+.02)*1000+';10';const dataset={...D.parse(raw,{xUnit:'ms',yUnit:'mV',delimiter:';',sigmaColumn:2,independent:true}),modelStamp:C.stamp(doc),name:'Banco'};const before=JSON.stringify(doc),r=E.compare(doc,dataset);assert.equal(dataset.raw,raw);assert.ok(Math.abs(r.rows[1].residual-.02)<1e-8);assert.ok(Math.abs(r.rows[1].z-2)<1e-4);assert.ok(r.stats.chi2>3.9);assert.equal(JSON.stringify(doc),before);assert.match(E.csv(r),/misurato_V/);});
test('outside-domain samples remain visible and are never extrapolated or silently discarded',()=>{const doc=project(),data=D.parse('s,V\n-1,2\n0,0\n100,3',{xUnit:'s'}),r=E.compare(doc,data);assert.equal(r.rows.length,3);assert.equal(r.stats.outside,2);assert.equal(r.rows[0].theory,null);assert.equal(r.stats.chi2,null);});
test('CSV validation rejects ambiguous units, unordered rows and inconsistent saved observations',()=>{assert.throws(()=>D.parse('a;b\n1;2\n0;3',{delimiter:';'}),/ordine/);assert.throws(()=>D.parse('a,b\n1,2\n2,3',{kind:'bode',xUnit:'ms'}),/Unità/);const d={...D.parse('x,y\n0,1\n1,2'),name:'test',modelStamp:'x'};d.points[0].y=9;assert.throws(()=>D.validateStudy({version:1,records:{test:d}}),/non corrispondono/);});
test('Bode compares the actual model at measured frequencies and wraps phase residuals',()=>{const doc=project();doc.analysis='bode';const f=1000,h=L.response(doc.circuits.rc,f),data=D.parse('f,g,phase\n1000,'+h.magnitude+','+(h.phase+360)+'\n2000,'+L.response(doc.circuits.rc,2000).magnitude+','+L.response(doc.circuits.rc,2000).phase,{kind:'bode',xUnit:'Hz',yUnit:'V/V',phaseColumn:2}),r=E.compare(doc,data);assert.ok(r.stats.maxAbsolute<1e-12);assert.ok(Math.abs(r.rows[0].phaseResidual)<1e-10);});
test('Bode phase uses its own uncertainty and respects the measured frequency domain',()=>{
 const doc=project(),p=doc.circuits.rc;p.fmin=100;p.fmax=2000;
 const angle=-Math.atan(2*Math.PI*1000*p.R*p.C)*180/Math.PI;
 const r=E.compare(doc,D.parse('f,g,p,u\n1000,1,'+(angle+365)+',2\n3000,0.2,-90,1',
  {kind:'bode',xUnit:'Hz',yUnit:'V/V',phaseColumn:2,phaseSigmaColumn:3}));
 assert.ok(Math.abs(r.rows[0].phaseResidual-5)<1e-10);
 assert.ok(Math.abs(r.rows[0].phaseZ-2.5)<1e-10);
 assert.equal(r.rows[1].phaseTheory,null);
 assert.equal(r.rows[1].status,'fuori intervallo');
 assert.match(E.csv(r),/"u_fase_deg","residuo_fase_normalizzato"/);
});
test('datasets survive guided and free reopening; model edits preserve observations and mark comparison history',()=>{const doc=project(),data={...D.parse('t,v\n0,0\n1,2'),name:'Misure',conditions:'CH2 DC',modelStamp:C.stamp(doc)};doc.comparisonStudy={version:1,records:{'rc:time':data}};const next=L.parse(L.serialize(doc));assert.deepEqual(next.comparisonStudy,doc.comparisonStudy);next.circuits.rc.R*=2;assert.equal(E.compare(next,data).previousModelChanged,true);const free=L.circuit(next);assert.deepEqual(M.parse(M.serialize(free)).comparisonStudy,doc.comparisonStudy);});
test('event-side interpolation distinguishes left and right samples and never crosses the domain',()=>{const rows=[{x:0,out:0},{x:1,out:0},{x:1,out:5},{x:2,out:5}];assert.equal(E.interpolate(rows,1,'left'),0);assert.equal(E.interpolate(rows,1,'right'),5);assert.equal(E.interpolate(rows,-1,'right'),null);});
test('free DC observations match a divider even when the configured model sweep descends',()=>{const doc=M.example('rc');Object.assign(doc.components.find(c=>c.type==='C'),{type:'R',value:10000});Object.assign(doc.settings,{dcStart:5,dcStop:0,dcPoints:11});const r=E.compare(doc,D.parse('V,Vout\n0,0\n2,1\n5,2.5\n6,3',{kind:'dc',xUnit:'V'}));assert.equal(r.stats.compared,3);assert.equal(r.stats.outside,1);assert.ok(r.stats.maxAbsolute<1e-10);assert.equal(r.rows[3].theory,null);});
test('VTC data use peak-to-peak voltage rather than instantaneous amplitudes',()=>{const p=L.defaults('inverting');p.opamp='ideal';const doc={experiment:p.type,circuits:{[p.type]:p},analysis:'vtc'},r=E.compare(doc,D.parse('Vpp,Vppout\n0.2,'+(.2*p.Rf/p.R1)+'\n0.4,'+(.4*p.Rf/p.R1),{kind:'vtc',xUnit:'Vpp'}));assert.equal(r.stats.compared,2);assert.ok(r.stats.maxAbsolute<1e-8);assert.match(r.warnings.join(),/VTC in ampiezza/);});
test('linear VTC fit honors the selected interval and calibrated uncertainties',()=>{
 const {linearFit}=require('../measurements');
 const points=D.parse('Vin_mVpp;Vout_mVpp;uOut_mVpp\n100;500;10\n200;900;20\n300;1300;40\n400;2000;10',{
   kind:'vtc',xUnit:'mVpp',yUnit:'mVpp',sigmaColumn:2,delimiter:';'
 }).points;
 const fit=linearFit(points,.31);
 assert.equal(fit.count,3);assert.equal(fit.weighted,true);
 assert.ok(Math.abs(fit.slope-4)<1e-12);assert.ok(Math.abs(fit.intercept-.1)<1e-12);
 assert.ok(Math.abs(fit.predict(.25)-1.1)<1e-12);
 assert.equal(linearFit(points.map(({sigma,...point})=>point),.31).weighted,false);
 assert.throws(()=>linearFit(points,.15),/tre misure/);
 assert.throws(()=>linearFit(points.map(point=>({...point,x:.2}))),/distinte/);
});
test('charge observations retain nominal Qin and baseline-subtracted peaks',()=>{const p=L.defaults('preamp');p.opamp='ideal';p.chargePoints=3;const doc={experiment:p.type,circuits:{[p.type]:p},analysis:'charge'},rows=L.charge(p),raw='Q_C,V\n'+rows.map(r=>r.x+','+(r.out+.01)).join('\n'),result=E.compare(doc,D.parse(raw,{kind:'charge',xUnit:'C'}));assert.equal(result.stats.compared,3);assert.ok(result.rows.every(r=>Math.abs(r.residual-.01)<1e-10));assert.match(result.warnings.join(),/baseline/);});
test('comparison exports preserve originals, missing values, signed numbers, units and current-model provenance',()=>{const doc=project(),dataset={...D.parse('t,V\n-1,-2\n0,0\n1,-0.2',{xUnit:'s'}),name:'<img src=x onerror=alert(1)>',conditions:'CH2 < GND'},result=E.compare(doc,dataset),before=JSON.stringify({doc,dataset}),info=require('../model-info').describe(L.circuit(doc)),html=E.report(result,dataset,doc,info),csv=E.csv(result);assert.ok(html.includes('t,V\n-1,-2\n0,0\n1,-0.2'));assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img/);assert.match(html,/u misura \/ V/);assert.match(html,/fuori intervallo/);assert.match(html,/Interpretazione delle colonne/);assert.match(csv,/-2\.000000000000e\+0,,/);assert.equal(JSON.stringify({doc,dataset}),before);doc.circuits.rc.R*=2;assert.throws(()=>E.report(result,dataset,doc,info),/cambiato/);});

test('absolute pulse maxima subtract each measured baseline without modifying raw observations',()=>{
 const p=L.defaults('preamp');Object.assign(p,{opamp:'ideal',chargePoints:3});Object.assign(p.wave1,{low:.02,level:-.78});const doc={experiment:'preamp',circuits:{preamp:p},analysis:'charge'},curve=L.charge(p),raw='Q,Vmax,Vbase,u_delta\n'+curve.slice().reverse().map((row,i)=>[row.x,row.out-2-i*.1,-2-i*.1,.01].join(',')).join('\n'),dataset=D.parse(raw,{kind:'charge',xUnit:'C',baselineColumn:2,sigmaColumn:3}),before=JSON.stringify(dataset),result=E.compare(doc,dataset);
 assert.ok(result.stats.maxAbsolute<1e-12);for(const row of result.rows){assert.ok(row.y<0);assert.ok(row.observed>0);assert.ok(Math.abs(row.observed-(row.y-row.baseline))<1e-12);}assert.equal(JSON.stringify(dataset),before);assert.equal(dataset.raw,raw);assert.deepEqual(require('../rc-analysis').rows(E.csv(result)).rows[0].slice(-3),['massimo_originale_V','baseline_misurata_V','picco_meno_baseline_V']);assert.match(E.report(result,{...dataset,name:'Baseline',conditions:''},doc,require('../model-info').describe(L.circuit(doc))),/ΔV = Vmax − baseline/);
 const saved={...doc,comparisonStudy:{version:1,records:{'preamp:charge':{...dataset,name:'Banco',modelStamp:C.stamp(doc)}}}};assert.deepEqual(L.parse(L.serialize(saved)).comparisonStudy,saved.comparisonStudy);
 for(const baselineColumn of [0,1,3,-1,NaN])assert.throws(()=>D.parse(raw,{kind:'charge',xUnit:'C',baselineColumn,sigmaColumn:3}));assert.throws(()=>D.parse('q,v,b\n1,2,\n2,3,1',{kind:'charge',xUnit:'C',baselineColumn:2}),/Baseline/);
});

test('comparison overlays retain the whole RC peak and residuals only at measured times',()=>{
 const doc=project(),duration=doc.circuits.rc.duration;
 const result=E.compare(doc,D.parse('t,V\n0,0\n'+duration+',0',{xUnit:'s'}));
 const {overlay,residual}=E.chartData(result);
 assert.equal(residual.length,2);
 assert.equal(overlay.filter(row=>Object.hasOwn(row,'observed')).length,2);
 assert.ok(overlay.some(row=>row.x>0&&row.x<duration&&row.prediction>4.8));
 assert.equal(overlay.filter(row=>Object.hasOwn(row,'prediction')).length,result.curve.length);
});

test('long CSV keeps all observed rows and round-trips with a raw-only record',()=>{
 const raw='tempo_s;misura_V\n'+Array.from({length:6500},(_,i)=>
  (i*1e-7).toExponential(10)+';'+(1-Math.exp(-i/1000)).toFixed(12)).join('\n');
 assert.ok(raw.length>200000);
 const dataset={...D.parse(raw,{xUnit:'s'}),name:'Acquisizione',modelStamp:'test'};
 assert.equal(dataset.points.length,6500);assert.ok(D.storesRawOnly('rc:time',dataset.format,raw));
 delete dataset.points;
 const doc=project();
 doc.comparisonStudy={version:1,records:{'rc:time':dataset}};
 const reopened=L.parse(L.serialize(doc));
 const result=E.compare(reopened,reopened.comparisonStudy.records['rc:time']);
 assert.equal(result.rows.length,6500);
 assert.equal(result.rows.at(-1).x,6499e-7);
 assert.equal(E.csv(result).split('\r\n').length,6501);
});
