const {test}=require('node:test');
const assert=require('node:assert/strict');
const Excel=require('../lab-xlsx.js');
const Lab=require('../lab-model.js');
const Compare=require('../comparison-data.js');
const Context=require('../study-context.js');
const project=()=>Lab.parse(Lab.serialize({name:'Banco',experiment:'rc',analysis:'time',
  circuits:{rc:Lab.defaults('rc')},layouts:{}}));
function run(doc,raw,format,name){
  return {...Compare.parse(raw,format),name,modelStamp:Context.stamp(doc)};
}

test('one sheet per requested experience, with blank measurements and unconfigured values in the day',()=>{
  const doc=project(),before=JSON.stringify(doc);
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==','base64');
  const options={choice:{day:1},images:{rc:{width:1,height:1,bytes:png}}};
  const sheets=Excel.describe(doc,options);
  assert.deepEqual(sheets.map(s=>s.name),['1a Circuito RC','1b Amplificatore invertente']);
  assert.ok(sheets.every(s=>s.charts.length===0));
  assert.ok(sheets[0].rows.some(r=>r.cells[0]==='R · Resistenza'&&typeof r.cells[1]==='number'));
  assert.ok(sheets[1].rows.some(r=>r.cells[0]==='R1 · Resistenza'&&r.cells[1]===null));
  assert.equal(Excel.describe(doc,{choice:{experiment:'inverting'}}).length,1);
  const zip=Buffer.from(Excel.build(doc,options));
  assert.ok(zip.includes('xl/media/schema1.png'));
  assert.ok(zip.includes('_xlnm.Print_Area'));
  assert.ok(zip.includes('showGridLines="1"'));
  assert.ok(sheets[1].rows.some(r=>r.style===6&&r.cells.length===3&&r.cells.every(value=>value===null)));
  assert.match(zip.toString(),/<c r="C[0-9]+" s="6"\/>/);
  assert.equal(JSON.stringify(doc),before);
});

test('measurement chart uses the active run, the selected columns and unchanged missing uncertainty',()=>{
  const doc=project();
  const raw='f;dB;u;fase\n10;-0.2;;\n100;-2;0;-30\n1000;-15;0.3;-81';
  const base=run(doc,raw,{kind:'bode',delimiter:';',xUnit:'Hz',yUnit:'dB',sigmaColumn:2,phaseColumn:3},'Misure Bode');
  doc.comparisonStudy={version:1,records:{'rc:bode':base,'rc:bode:run-alt':{...base,name:'Altra serie'},'inverting:bode':base},active:{'rc:bode':'rc:bode'}};
  const [s]=Excel.describe(doc);
  assert.deepEqual(s.charts.map(c=>c.title),['Misure Bode · Modulo','Misure Bode · Fase']);
  assert.ok(s.charts.every(c=>c.logX));
  const [chart]=s.charts,points=s.rows.slice(chart.from-1,chart.to).map(r=>r.cells);
  assert.deepEqual(points,[[10,-.2,null,null],[100,-2,0,-30],[1000,-15,.3,-81]]);
  assert.equal(chart.series[0].error,2);
  assert.ok(!s.rows.some(r=>r.cells.includes('Altra serie')));
});

test('charge uses the analysis baseline definition and keeps the original measured peaks',()=>{
  const doc=project();
  const data=run(doc,'q;out;base\n3;16;10\n2;13;9\n1;13;11',
    {kind:'charge',delimiter:';',xUnit:'pC',yUnit:'V',baselineColumn:2},'Linearità');
  data.presentation={fields:{'data-cmp-fit':true}};
  doc.comparisonStudy={version:1,records:{'rc:charge':data}};
  const [sheet]=Excel.describe(doc);
  const [c]=sheet.charts;
  assert.equal(c.series.length,2);
  const rows=sheet.rows.slice(c.from-1,c.to).map(r=>r.cells);
  assert.deepEqual(rows.map(r=>r.slice(1)),[[6,10,16],[4,9,13],[2,11,13]]);
  const fitRange=c.series[1].range;
  assert.notEqual(fitRange.from,c.from);
  assert.ok(sheet.rows.slice(fitRange.from-1,fitRange.to).every(({cells:[x,y]})=>Math.abs(y-2*x)<1e-12));
});

test('worksheet titles from data stay in text cells and the bank readings retain real zero values',()=>{
  const doc=project();
  const d=run(doc,'x;y\n0;1\n1;0',{kind:'time',delimiter:';',xUnit:'ms',yUnit:'V'},'=1+1');
  doc.comparisonStudy={version:1,records:{'rc:time':d}};
  const stamp='item-v1-1234';
  doc.assemblyStudy={version:1,records:{'guided:rc':{signature:'mount-v1-1234',active:false,index:0,note:'',checks:{},items:{'measurement:OUT':{stamp,status:'checked',note:'',measured:{stamp,value:0,unit:'V',date:'2026-12-12T10:00:00Z'}}}}}};
  const [s]=Excel.describe(doc);
  assert.ok(s.rows.some(r=>JSON.stringify(r.cells)==='["OUT",0,"V"]'));
  const zip=Buffer.from(Excel.build(doc));
  assert.ok(zip.includes('t="inlineStr"><is><t xml:space="preserve">=1+1'));
});
