const {test}=require('node:test');
const assert=require('node:assert/strict');
const A=require('../lab-capture-model'),D=require('../comparison-data'),L=require('../lab-model');
const X=require('../lab-xlsx'),C=require('../study-context');
const section=(id,key)=>A.sections(id).find(s=>s.id===key);

test('every guided experience has a distinct set of relevant acquisition sections',()=>{
 for(const entry of L.CATALOG){
  const sections=A.sections(entry.id);
  assert.ok(sections.some(s=>s.fields?.length),entry.id);
  assert.ok(sections.some(s=>s.kind),entry.id);
  assert.equal(new Set(sections.map(s=>s.id)).size,sections.length);
  for(const item of sections.filter(s=>s.kind)){
   assert.ok(D.xUnits(item.kind).includes(item.xUnit),item.name);
   assert.ok(D.yUnits(item.kind).includes(item.yUnit),item.name);
  }
 }
 assert.deepEqual(A.sections('rc').filter(s=>s.kind==='time').map(s=>s.id),['bnc','sonda']);
 assert.equal(A.sections('mos-iv').filter(s=>s.kind==='mosOutput').length,3);
});

test('clipboard data keep cells aligned, decimal commas and the original sweep order',()=>{
 const rows=A.clipboard('f\tVin\tVout\tσ\tFase\r\n320\t1\t447\t\t-65\r\n160\t1\t707\t0,08\t-45',6);
 assert.deepEqual(rows,[['320','1','447','','-65'],['160','1','707','0,08','-45']]);
 const item=section('rc','bode');
 const state={...A.defaults(item),uncertainty:'manual',includePhase:true,rows,units:['Hz','Vpp','mVpp','dB','°','°']};
 const run=A.toDataset(item,state);
 assert.deepEqual(run.points.map(p=>p.x),[160,320]);
 assert.deepEqual(run.points.map(p=>p.phase),[-45,-65]);
 assert.ok(Math.abs(run.points[0].y-20*Math.log10(.707))<1e-12);
 assert.equal(run.points[0].sigma,.08);
 assert.equal(run.points[1].sigma,undefined);
 assert.equal(state.rows[0][0],'320');
 assert.match(run.raw,/160;.*;1;707$/m);
 assert.deepEqual(A.clipboard('4,9\n0,08',1),[['4,9'],['0,08']]);
 assert.throws(()=>A.clipboard('1\t2\t3\n2\t4\t6',2),/più colonne/);
});

test('absolute pulse peaks and bridge channels feed the existing numerical interpretation',()=>{
 let item=section('preamp','charge');
 let run=A.toDataset(item,{...A.defaults(item),rows:[['2','0,51','0,11','0,01'],['4','0,84','0,04','']]});
 assert.deepEqual(run.points.map(p=>p.baseline),[.11,.04]);
 assert.ok(Math.abs(D.observedValue('charge',run.points[1])-.80)<1e-12);
 run=A.toDataset(item,{...A.defaults(item),rows:[['2','0,51','0,11'],['4','0,84']]});
 assert.ok(Math.abs(D.observedValue('charge',run.points[0])-.4)<1e-14);
 assert.equal(D.observedValue('charge',run.points[1]),.84);
 item=section('bridge-rectifier','canali');
 run=A.toDataset(item,{...A.defaults(item),units:['ms','mV','V',''],rows:[['0','500','1'],['1','-500','-1']]});
 assert.deepEqual(run.points.map(p=>[p.ch1,p.ch2,p.y]),[[.5,1,.5],[-.5,-1,-.5]]);
});

test('project reload keeps scale, independent RC acquisitions and manually imported data',()=>{
 const id='rc',doc={experiment:id,circuits:{rc:L.defaults('rc')},analysis:'time',layouts:{},name:'Prova raccolta'};
 const study={version:1,records:{},active:{},capture:{}};
 for(const label of ['bnc','sonda','bode']){
  const item=section(id,label),state={...A.defaults(item),rows:label==='bode'?
   [['100','1','0,95','','','','200 mV/div','100 mV/div'],['160','1','0,71']]:[['0','5'],['1','2']]};
  const key=A.recordId(id,item);
  study.records[key]={...A.toDataset(item,state),name:item.name,modelStamp:C.stamp(doc)};
  study.capture[A.slot(id,item)]=state;
  study.active[A.base(id,item)]=key;
 }
 study.records['rc:time']={...D.parse('t;v\n0;1\n1;0',{delimiter:';'}),name:'Importazione CSV',modelStamp:C.stamp(doc)};
 study.active['rc:time']='rc:time';
 const bank={...A.defaults(section(id,'banco')),rows:[['100,2'],['4,7']],scales:['200 kΩ']};
 study.capture['rc:banco']=bank;
 const reopened=L.parse(L.serialize({...doc,comparisonStudy:study}));
 assert.deepEqual(reopened.comparisonStudy.capture['rc:banco'],bank);
 assert.deepEqual(X.runs(reopened,'rc').map(run=>run.name),[
  'Scarica di C · cavo BNC','Scarica di C · sonda','Importazione CSV','Risposta in frequenza'
 ]);
 assert.deepEqual(X.benchRows(reopened,L.CATALOG[0]).slice(0,2),[
  ['Resistenza',100.2,'kΩ','200 kΩ'],['Condensatore',4.7,'nF','']
 ]);
 const sheet=X.describe(reopened,{choice:{experiment:id}})[0];
 const cells=sheet.rows.map(row=>row.cells);
 assert.ok(cells.some(row=>row.includes('Scala')));
 assert.ok(cells.some(row=>row.includes('Vpp OUT (Vpp)')));
 assert.ok(cells.some(row=>row.includes('200 mV/div')));
});

test('truth table uses measured voltages in volts and keeps missing levels blank',()=>{
 const section=A.sections('cmos-nand').find(item=>item.id==='livelli');
 const doc={comparisonStudy:{capture:{'cmos-nand:livelli':{...A.defaults(section),
  units:['mV','V','V','mV'],rows:[['4900'],[],['4,95'],['83']]}}}};
 assert.deepEqual(A.truthVoltages(doc,'cmos-nand'),[4.9,null,4.95,.083]);
});

test('recognized logbook headers map interleaved full scales and skip derived Excel columns',()=>{
 const diode=A.clipboardLogbook(section('diode-iv','iv'),'amplitudes',
  'VD (mV)\tFondo scala\tID (uA)\tFondo scala\tR\n520\t2 V\t7,5\t20 uA\tR1');
 assert.deepEqual(diode,{ranges:true,rows:[['520','7,5','','2 V','20 uA','R1','']]});
 const bode=A.clipboardLogbook(section('preamp','bode'),'amplitudes',
  'Frequenza (kHz)\tVpp IN\tV/div\tVpp OUT\tV/div\tA[dB]\n1\t1,5\t0,5 V\t0,3\t0,1 V\t-14');
 assert.deepEqual(bode,{ranges:true,rows:[['1','1,5','0,3','','','','0,5 V','0,1 V']]});
 const time=A.clipboardLogbook(section('rc','bnc'),'amplitudes','t (ms)\tV\tln(V)\n0,5\t2,2\t0,788');
 assert.deepEqual(time,{ranges:false,rows:[['0,5','2,2','']]});
});


test('scope uncertainty is opt-in and follows the effective V/div reading',()=>{
 const item=section('rc','bnc');
 const state={...A.defaults(item),defaultRanges:['500 µs/div','296 mV/div'],
  rows:[['0','5'],['1','3','','','200 mV/div']]};
 const unweighted=A.toDataset(item,state);
 assert.deepEqual(unweighted.points.map(p=>p.sigma),[undefined,undefined]);
 assert.equal(unweighted.points[1].y,3);
 const weighted=A.toDataset(item,{...state,uncertainty:'auto'});
 const expected=[Math.sqrt((.0296**2+.15**2)/6),Math.sqrt((.02**2+.09**2)/6)];
 weighted.points.forEach((point,i)=>assert.ok(Math.abs(point.sigma-expected[i])<1e-14));
 assert.match(weighted.format.captureUncertainty,/scala se varia/);
 const blank=A.toDataset(item,{...state,uncertainty:'auto',defaultRanges:[]});
 assert.equal(blank.points[0].sigma,undefined);
 assert.ok(Math.abs(blank.points[1].sigma-.02/Math.sqrt(6))<1e-14);
 const invalidScale=A.toDataset(item,{...state,uncertainty:'auto',defaultRanges:['','0 V/div']});
 assert.deepEqual(invalidScale.points.map(p=>p.sigma),blank.points.map(p=>p.sigma));
});

test('Bode combines both scope readings and includes phase only when requested',()=>{
 const item=section('rc','bode');
 const state={...A.defaults(item),rows:[['160','1','707','','-45','1'],['320','1','447']],
  units:['Hz','Vpp','mVpp','dB','°','°'],defaultRanges:['200 mV/div','100 mV/div'],uncertainty:'auto'};
 let run=A.toDataset(item,state);
 const expected=20/Math.log(10)*Math.hypot(.1*.2/Math.sqrt(6),.1*.1/(.707*Math.sqrt(6)));
 assert.ok(Math.abs(run.points[0].sigma-expected)<1e-14);
 assert.equal(run.points[0].phase,undefined);
 run=A.toDataset(item,{...state,includePhase:true});
 assert.equal(run.points[0].phase,-45);
 assert.equal(run.points[0].phaseSigma,1);
 assert.equal(run.points[1].phase,undefined);
 assert.ok(Math.abs(run.points[0].sigma-expected)<1e-14);
});

test('bridge differences use both channel scales without altering the measured difference',()=>{
 const item=section('bridge-rectifier','canali');
 const state={...A.defaults(item),uncertainty:'auto',defaultRanges:['','100 mV/div','200 mV/div'],
  units:['ms','V','mV',''],rows:[['0','0,5','900'],['1','0,8','200']]};
 const [first,second]=A.toDataset(item,state).points;
 const expected=Math.hypot(.01,.02)/Math.sqrt(6);
 assert.ok(Math.abs(first.sigma-expected)<1e-14);
 assert.ok(Math.abs(first.y-.4)<1e-14);
 assert.ok(Math.abs(second.y+.6)<1e-14);
});

test('reopening a previous acquisition exposes manual sigma and saved phase',()=>{
 const item=section('rc','bode');
 const state={mode:'amplitudes',rows:[['100','1','0,9','0,1','-20']]};
 const detail=A.detailsFor(item,state);
 assert.equal(detail.uncertainty,'manual');
 assert.equal(detail.includePhase,true);
});

test('common Bode input fills only missing inputs and a single valid row remains exportable',()=>{
 const item=section('rc','bode');
 const mapped=A.clipboardLogbook(item,'amplitudes','Frequenza (Hz)\tV/div\tVpp OUT\tA[dB]\n100\t0,2 V\t0,5\t-6\n200\t0,2 V\t\t');
 assert.deepEqual(mapped.rows[0],['100','','0,5','','','','','0,2 V']);
 const state={...A.defaults(item),inputs:['1'],rows:mapped.rows,showRanges:true};
 const run=A.toDataset(item,state);
 assert.equal(run.points.length,1);
 assert.ok(Math.abs(run.points[0].y+6.020599913279624)<1e-12);
 const key=A.recordId('rc',item);
 const doc={comparisonStudy:{capture:{'rc:bode':state},records:{[key]:run}}};
 assert.deepEqual(A.partialTables(doc,'rc')[0].rows,[[200,null,null,null,'0,2 V']]);
 assert.throws(()=>D.parse('f;y\n100;0.5',{kind:'bode',xUnit:'Hz',yUnit:'dB'}),/Servono 2/);
});

test('pulse duration derives charge from measured input and the scope cursor uses time/div',()=>{
 const item=section('preamp','charge');
 const state={...A.defaults(item),inputs:['100','-1'],rows:[['','0.5','','','','','5','200'],['','0.7','','','','','8','200']]};
 const {points}=A.toDataset(item,state);
 assert.ok(Math.abs(points[0].x-50e-12)<1e-22);
 assert.ok(Math.abs(points[1].x-80e-12)<1e-22);
 const time=section('rc','punti-bnc');
 const readings={...A.defaults(time),uncertainty:'auto',rows:[[],[],['2']],scales:['','','500 µs/div']};
 assert.ok(Math.abs(A.scalarSigma(time.fields[2],readings,2)-.5*.1*Math.SQRT2/Math.sqrt(6))<1e-15);
});

function captureFixture(){
 const doc={experiment:'rc',circuits:{rc:L.defaults('rc')},analysis:'time',layouts:{},name:'Quaderno parziale',
  comparisonStudy:{version:1,records:{},capture:{}}};
 const save=(id,key,values,fields)=>{
  const item=section(id,key),state={...A.defaults(item),...values},study=doc.comparisonStudy;
  study.capture[A.slot(id,item)]=state;
  if(item.kind){
   const run=A.toDataset(item,state);
   if(run)study.records[A.recordId(id,item)]={...run,name:item.name,modelStamp:'fixture',
    ...(fields?{presentation:{fields}}:{})};
  }
 };
 return {doc,save};
}

test('the RC summary uses the saved fit interval and keeps unavailable estimates empty',()=>{
 const {doc,save}=captureFixture();
 save('rc','banco',{rows:[['100'],['4.7']]});
 save('rc','punti-bnc',{rows:[[],[],['2']],scales:['','','500 µs/div'],uncertainty:'auto'});
 const fit={'data-cmp-fit':true,'data-cmp-fit-min':'1','data-cmp-fit-max':'6'};
 save('rc','bnc',{rows:[['0','2']]},fit);
 save('rc','sonda',{rows:Array.from({length:8},(_,i)=>[String(i),String(i===0?80:1+3*Math.exp(-i/2))])},fit);
 const [{rows}]=A.reportTables(doc,'rc');
 assert.ok(Math.abs(rows[0][1]-.47)<1e-14);
 assert.ok(Math.abs(rows[1][2]-.5*.1*Math.SQRT2/Math.sqrt(6))<1e-15);
 assert.deepEqual(rows[2].slice(1),[null,null]);
 assert.ok(Math.abs(rows[4][1]-2)<5e-5);
 assert.equal(rows[5][1],null);
 const [sheet]=X.describe(doc,{choice:{experiment:'rc'}});
 assert.ok(sheet.rows.some(row=>row.cells[0]==='Cavo BNC · fit'&&row.cells[1]===null));
});

test('the Q comparison preserves the old setup and the CMOS table keeps individual missing cells',()=>{
 const {doc,save}=captureFixture();
 save('mos-iv','banco',{units:['MΩ','V','V','V','µA'],rows:[[],[],['2'],['7'],['700']]});
 save('mos-amplifier','banco',{rows:[['10'],['14'],[],['7.1']]});
 const [q]=A.reportTables(doc,'mos-amplifier');
 assert.deepEqual(q.rows[0],['VGS (V)',2,null,null]);
 assert.ok(Math.abs(q.rows[2][2]-.69)<1e-13);
 assert.match(q.note,/RD/);
 save('cmos-nor','livelli',{units:['mV','V','V','V'],rows:[['4800','0','0'],['','0','5'],['0','','0']]});
 const restored=L.parse(L.serialize(doc));
 assert.deepEqual(A.reportTables(restored,'cmos-nor')[0].rows,[
  ['00',0,0,4.8],['01',0,5,null],['10',null,0,0],['11',null,null,null]
 ]);
 const [sheet]=X.describe(restored,{choice:{experiment:'cmos-nor'}});
 assert.ok(sheet.rows.some(row=>JSON.stringify(row.cells)===JSON.stringify(['01',0,5,null])));
});

test('scope channels and shaper configurations use their own sample coordinates, even with one channel absent',()=>{
 const {doc,save}=captureFixture();
 save('nmos-nor','tempo',{units:['µs','mV',''],rows:[['10','','','','','1.2'],['20','500','','','','']]});
 const [digital]=A.traceGroups(doc,'nmos-nor');
 assert.deepEqual(digital.series.map(s=>s.label),['IN1','OUT']);
 assert.ok(Math.abs(digital.series[0].points[0].x-10e-6)<1e-15);
 assert.ok(Math.abs(digital.series[1].points[0].x-20e-6)<1e-15);
 assert.equal(digital.series[1].points[0].y,.5);
 save('nmos-nor','ingressi',{rows:[['1','','','','','0']]});
 assert.deepEqual(A.traceGroups(doc,'nmos-nor')[0].series.map(trace=>trace.label),['IN1']);
 save('shaper-buffer','bode',{rows:[['1','1','0.5']]});
 save('shaper-buffer','bode-senza',{rows:[['2','1','0.25']]});
 const [bode]=A.traceGroups(doc,'shaper-buffer');
 assert.deepEqual(bode.series.map(s=>s.points[0].x),[1000,2000]);
 const [sheet]=X.describe(doc,{choice:{experiment:'shaper-buffer'}});
 assert.equal(sheet.charts.length,1);
 assert.deepEqual(sheet.charts[0].series.map(trace=>[trace.label,trace.xColumn]),[['Con buffer',0],['Senza buffer',3]]);
});

test('meter formulas respect the actual range, assigned quantity and reading units',()=>{
 const {doc,save}=captureFixture(),unit=['mV','µA',''],meters=[
  ['Voltmetro','voltage','2 V','1 mV','0.2','2','x'],
  ['Amperometro','current','20 µA','0.01 µA','0.1','3','y']
 ];
 save('diode-iv','iv',{units:unit,uncertainty:'auto',meters,
  rows:[['500','7.5','','2 V','20 µA'],['510','8','','2 V','200 µA'],['520','','','2 V','20 µA']]});
 const reopened=L.parse(L.serialize(doc));
 const [,budget]=A.reportTables(reopened,'diode-iv');
 assert.ok(Math.abs(budget.rows[0][1]-3/Math.sqrt(3))<1e-13);
 assert.ok(Math.abs(budget.rows[0][3]-.0375/Math.sqrt(3))<1e-13);
 assert.equal(budget.rows[1][3],null);
 assert.equal(budget.rows[2][2],null);
 const [run]=X.runs(reopened,'diode-iv');
 assert.ok(Math.abs(run.points[0].sigma-.0375e-6/Math.sqrt(3))<1e-17);
 assert.equal(run.points[1].sigma,undefined);
 assert.ok(X.describe(reopened,{choice:{experiment:'diode-iv'}})[0].rows.some(row=>row.cells.includes('Amperometro')));
});

test('scope timing and equivalent vertical scales keep their independent reading terms',()=>{
 const item=section('rc','bnc');
 const state={...A.defaults(item),uncertainty:'auto',instruments:['scope','scope'],
  defaultRanges:['500 µs/div','200 mV/div'],
  rows:[['0','1'],['1','-2','','0.001 s/div','0.2 V/div'],['2','','2','1 s/div','1 V/div']]};
 const {points}=A.toDataset(item,state);
 // The incomplete voltage reading must not introduce a third vertical scale.
 assert.ok(points.every(point=>Math.abs(point.sigma-.00816496580927726)<1e-14));
 const changes=A.scaleChanges(item,state);
 assert.deepEqual(changes,[true,false]);
 assert.ok(Math.abs(A.seriesReadingSigma(item,state,state.rows[0],0,changes)-.0288675134594813)<1e-14);
 assert.ok(Math.abs(A.seriesReadingSigma(item,state,state.rows[1],0,changes)-Math.sqrt((.1**2*2+.03**2)/6))<1e-14);
});

test('named meters reuse lab specifications and include percent only across different scales',()=>{
 const {doc,save}=captureFixture();
 const item=section('diode-iv','iv');
 const state={...A.defaults(item),uncertainty:'auto',instruments:['metrix','agilent'],
  defaultRanges:['1 V','60 µA'],rows:[['500','10'],['600','20','','1000 mV','600 µA'],['700','0.7','','1 V','6 A']]};
 const {points}=A.toDataset(item,state);
 const tolerance=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-13,actual+' vs '+expected);
 tolerance(points[0].sigma,6.92820323027551e-8);
 tolerance(points[1].sigma,2.309401076758503e-7);
 const changes=A.scaleChanges(item,state);
 assert.deepEqual(changes,[false,true]);
 tolerance(A.seriesReadingSigma(item,state,state.rows[0],0,changes),.0461880215351701);
 const fixed={...state,rows:[state.rows[0],['600','20','','1000 mV','0.06 mA']]};
 tolerance(A.toDataset(item,fixed).points[1].sigma,1.1547005383792517e-8);
 assert.equal(A.toDataset(item,{...state,rows:[['200','800','','1 V','6 A']]}).points[0].sigma,undefined);
 const charge=section('preamp','charge');
 const pulse=A.toDataset(charge,{...A.defaults(charge),uncertainty:'auto',instruments:['','metrix'],
  defaultRanges:['','1 V'],rows:[['10','0.4','0.1']]}).points[0];
 tolerance(D.observedValue('charge',pulse),.3);
 tolerance(pulse.sigma,.0000653197264742181);
 save('diode-iv','iv',state);
 const reopened=L.parse(L.serialize(doc));
 assert.deepEqual(reopened.comparisonStudy.capture['diode-iv:iv'].instruments,['metrix','agilent']);
 const [budget]=A.reportTables(reopened,'diode-iv');
 assert.match(budget.note,/Metrix MTX 3292.*Agilent U1232A/);
 assert.equal(budget.rows.length,3);
 assert.ok(X.describe(reopened,{choice:{experiment:'diode-iv'}})[0].rows.some(row=>row.cells.includes('Incertezze · Caratteristica del diodo')));
});

test('plausibility checks distinguish conversion errors from normal Shaper and ripples readings',()=>{
 const shaper=section('shaper','banco'),state=A.defaults(shaper);
 state.rows=[['15'],['-15'],['148,11'],['10'],['66'],['2200'],['65'],[''],['0']];
 assert.deepEqual(A.checkReadings('shaper',shaper,state),{issues:[],checked:8});
 state.rows[1]=['15'];
 assert.equal(A.checkReadings('shaper',shaper,state).issues.length,0);
 state.units[4]='nF';
 state.rows[1]=['150'];
 const before=JSON.stringify(state);
 let result=A.checkReadings('shaper',shaper,state);
 assert.deepEqual(result.issues.map(({row,reason})=>[row,reason]),[[1,'intervallo'],[4,'intervallo']]);
 assert.equal(result.issues[0].magnitude,true);
 assert.ok(Math.abs(result.issues[1].high-22)<1e-12);
 assert.equal(JSON.stringify(state),before);
 state.rows[4]=['0,066'];
 assert.deepEqual(A.checkReadings('shaper',shaper,state).issues.map(i=>i.row),[1]);
 const filter=section('half-wave-rc','fast');
 const samples={...A.defaults(filter),rows:[['1000'],['4,7'],[''],['0']]};
 assert.equal(A.checkReadings('half-wave-rc',filter,samples).issues.length,0);
 samples.rows[0]=['50'];
 assert.equal(A.checkReadings('half-wave-rc',filter,samples).issues[0].row,0);
});

test('plausibility checks preserve signed waveforms, partial rows and intermediate logic levels',()=>{
 const time=section('shaper','tempo'),wave={...A.defaults(time),rows:[['-0.1','-0.01'],['0'],['','100'],[],['x','']]};
 assert.deepEqual(A.checkReadings('shaper',time,wave).issues.map(({row,column,reason})=>[row,column,reason]),
  [[2,1,'intervallo'],[4,0,'numero']]);
 const diode=section('diode-iv','iv');
 const iv={...A.defaults(diode),rows:[['0','0'],['600','10000'],['700','50000']]};
 assert.deepEqual(A.checkReadings('diode-iv',diode,iv).issues.map(({row,column})=>[row,column]),[[2,1]]);
 const levels=section('cmos-nor','livelli');
 const logic={...A.defaults(levels),rows:[['2,4','0','5'],['0','5','0'],['12','5','5']]};
 assert.deepEqual(A.checkReadings('cmos-nor',levels,logic,5).issues.map(({row,column})=>[row,column]),[[2,0]]);
 const bank=section('rc','banco');
 const rc={...A.defaults(bank),rows:[['20']],scales:['6 kΩ'],instruments:['agilent']};
 assert.equal(A.checkReadings('rc',bank,rc).issues[0].reason,'scala');
});


test('checks follow the amplitude conventions of Bode and VTC regardless of display units',()=>{
 const bode=section('rc','bode');
 const amplitudes={...A.defaults(bode),rows:[['100','1','0'],['200','','0,1'],['300','1','0,2']],inputs:['0']};
 assert.deepEqual(A.checkReadings('rc',bode,amplitudes).issues.map(({row,column,setup,reason})=>[row,column,setup,reason]),
  [[0,2,undefined,'positivo'],[undefined,undefined,0,'positivo']]);
 amplitudes.inputs=['1'];
 amplitudes.rows.shift();
 assert.equal(A.checkReadings('rc',bode,amplitudes).issues.length,0);
 assert.equal(A.toDataset(bode,amplitudes).points.length,2);
 const impedance={...A.defaults(bode,'gain'),units:['Hz','Ω'],rows:[['100','0'],['200','20'],['300','-20']]};
 assert.deepEqual(A.checkReadings('rc',bode,impedance).issues.map(({row,column})=>[row,column]),[[2,1]]);
 const vtc=section('bandwidth','vtc');
 const transfer={...A.defaults(vtc),units:['Vpp','mV'],rows:[['0','0'],['1','-300'],['2','1000']]};
 assert.deepEqual(A.checkReadings('bandwidth',vtc,transfer).issues.map(({row,column})=>[row,column]),[[1,1]]);
 const logic=section('cmos-inverter','banco');
 assert.deepEqual(A.checkReadings('cmos-inverter',logic,{...A.defaults(logic),rows:[['5'],['50']]}).issues.map(issue=>issue.row),[1]);
});

test('Excel mapping preserves the pulse width, distinguishes duty from frequency and checks injected charge',()=>{
 const item=section('preamp','charge');
 const sample='f (Hz)\tT [us]\tQin [C]\tVmax_pre\tV/div\n500\t2\t4,4124E-11\t0,2\t0,1';
 const plan=A.clipboardLogbook(item,'amplitudes',sample,true);
 assert.deepEqual(plan.rows[0],['4,4124E-11','0,2','','','','0,1','2','500']);
 const unit=A.pasteUnit(plan.sources[0],['C','pC'],'pC');
 assert.equal(A.convertCell(plan.rows[0][0],unit,'pC'),'44.124');
 assert.equal(A.pasteUnit(plan.sources[6],['µs','ms'],'ms'),'µs');
 const chain=A.clipboardLogbook(item,'amplitudes',sample.replace('f (Hz)','duty').replace('Vmax_pre','Vout [V]'));
 assert.equal(chain.rows[0][7],'');
 const state={...A.defaults(item),inputs:['45,78','1,01'],rows:[['44,124','0,2','','','','','2'],['500','2','','','','','2']]};
 assert.deepEqual(A.chargeChecks(item,state),[1]);
 assert.throws(()=>A.clipboardLogbook(item,'amplitudes',sample.replace('V/div','Qin [C]')),/Più colonne/);
});

test('common-mode and Bode units come from headers, prefix rows or a consistent dB ratio',()=>{
 const common=section('difference','comune'),bode=section('shaper','bode');
 const m=A.clipboardLogbook(common,'amplitudes','Vin (V)\tV/div\tVout (mV)\tV/div\tAc\n1,02\t200mV\t7,2\t20mV\t0,007',true);
 const unit=A.pasteUnit(m.sources[1],['Vpp','mVpp'],'Vpp');
 assert.equal(A.convertCell(m.rows[0][1],unit,'Vpp'),'0.0072');
 for(const prefix of ['','\t\t\tmV\t\t\n']){
  const plan=A.clipboardLogbook(bode,'amplitudes',prefix+'frequenza [kHz]\tVpp IN\tV/div\tVpp OUT\tV/div\tA[dB]\n0,05\t1,01\t500mV\t2,4\t20mV\t-52,48',true);
  assert.equal(A.pasteUnit(plan.sources[2],['Vpp','mVpp'],'Vpp'),'mVpp');
  assert.equal(A.pasteUnit(plan.sources[0],['kHz','Hz'],'Hz'),'kHz');
 }
 assert.throws(()=>A.pasteUnit({name:'Vin (kHz)'},['Vpp','mVpp'],'Vpp'),/non compatibile/);
});

test('cable correction is reversible, retains raw readings and applies to both shaper capacitors',()=>{
 for(const id of ['preamp','shaper']){
  const item=section(id,'banco'),state=A.defaults(item);
  state.rows=[[],[],[],['687,63'],['236'],['87']];state.rows[A.cableIndex(item)]=['20'];
  const {doc,save}=captureFixture();save(id,'banco',state);
  const reopened=L.parse(L.serialize(doc));
  const saved=reopened.comparisonStudy.capture[id+':banco'];
  assert.equal(A.numericReading(saved,4),236e-12);
  assert.ok(A.sameReading(A.modelReading(item,saved,4),216e-12));
  if(id==='shaper')assert.ok(A.sameReading(A.modelReading(item,saved,5),67e-12));
  else assert.ok(Math.abs(A.results(reopened,id)[0][1]-148.52808)<1e-10);
  saved.subtractCable=false;
  assert.ok(A.sameReading(A.modelReading(item,saved,4),236e-12));
 }
});

test('Q uses paired readings and the sheet limits remain distinct from plausibility checks',()=>{
 const bank=section('mos-iv','banco'),state={...A.defaults(bank),rows:[[],['2,3702'],['2,167'],['7,0103'],['709'],['500']]};
 const doc={comparisonStudy:{capture:{'mos-iv:banco':state}}};
 assert.equal(A.reportTables(doc,'mos-amplifier')[0].rows[0][1],2.3702);
 assert.equal(A.suggestedInputs(doc,'mos-iv',section('mos-iv','out1'))[0],'2.3702');
 state.rows[1]=[];assert.equal(A.qGate(state),null);
 const transfer=section('mos-iv','transfer'),vtc=section('mos-amplifier','vtc');
 const data={...A.defaults(transfer),rows:[['4,5','4000'],['4,493','5070'],['4,51','3500']]};
 assert.deepEqual(A.sheetLimits('mos-iv',transfer,data).map(w=>w.row),[1,2]);
 assert.equal(A.pointCount(transfer,data),3);
 assert.deepEqual(A.sheetLimits('mos-amplifier',vtc,{...A.defaults(vtc),units:['mVpp','Vpp'],rows:[['1000'],['1010']]}).map(w=>w.row),[1]);
});
