const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const LatexExport=require('../latex-export');

const window={LatexExport};
for(const name of ['lab-pdf','comparison-table']){
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..',name+'.js'),'utf8'),{window});
}

test('the LaTeX report renders the current session without interpreting student text or fabricating results',()=>{
  const {LabPdf}=window;
  const report=LabPdf.compose({
    title:'Prima prova & \u005cinput{altro}',date:'2026-12-12',day:2,
    experiences:[
      {entry:{name:'Amplificatore',step:2},schema:'schema-0.png',components:[['R',10,'kΩ']],bench:[],
        analyses:[{title:'Risposta & fase',conditions:"Sonda ×10",note:'',estimates:[],image:'analisi-0-0.png',
          table:{head:['Frequenza (Hz)','u (V)'],rows:[['200','']]}}]},
      {entry:{name:'Derivatore',step:3},schema:'schema-1.png',components:[['C',null,null]],bench:[],analyses:[]}
    ]
  });
  assert.match(report,/Prima prova \\& \\textbackslash\{\}input\\\{altro\\\}/);
  assert.match(report,/schema-0\.png[\s\S]*analisi-0-0\.png[\s\S]*schema-1\.png/);
  assert.match(report,/200 &  \\\\/);
  assert.match(report,/\\figura\{\\linewidth\}\{48mm\}\{schema-0\.png\}/);
  assert.match(report,/\\figura\{\\linewidth\}\{55mm\}\{analisi-0-0\.png\}/);
  assert.match(report,/\\rowcolor\{intestazione\}/);
  assert.doesNotMatch(report,/\\input\{/);
  assert.equal(LabPdf.fileName({day:2},'2026-12-12'),'Circuit-Lab-giornata-2-2026-12-12.pdf');
});

test('the academic report table preserves units, missing values and the original channels',()=>{
  const result=window.ComparisonTable.reportData({xUnit:'ms',yUnit:'mV',xScale:1e-3,yScale:1e-3,
    rows:[{x:0.01,observed:0.03466,estimated:0.0348999,sigma:0.002,ch1:0.7,ch2:0.73466},
      {x:0.02,observed:0.04,ch1:0.7,ch2:0.74}]},
    {style:'academic',digits:2,fit:true,roundFit:true,xLabel:'Tempo',yLabel:'Vᴮ − Vᴬ',uLabel:'u',
      extra:[{key:'ch1',label:'CH1 · A',unit:'V',scale:1},{key:'ch2',label:'CH2 · B',unit:'V',scale:1}]});
  assert.deepEqual(Array.from(result.head),['Tempo (ms)','Vᴮ − Vᴬ (mV)','u (mV)','Fit (mV)','CH1 · A (V)','CH2 · B (V)']);
  assert.deepEqual(Array.from(result.rows[0]),['10','34,7','2,0','34,9','0,7','0,73466']);
  assert.deepEqual(Array.from(result.rows[1]),['20','40','','','0,7','0,74']);
});

test('long report titles and imported labels can wrap without changing their text',()=>{
  const identifier='RPT1234567890'.repeat(7);
  const report=window.LabPdf.compose({title:identifier,date:'2026-12-12',
    experiences:[{
      entry:{name:'Circuito RC',day:1},schema:'schema-0.png',components:[],bench:[],
      analyses:[{title:identifier,conditions:identifier,estimates:[],table:{head:[],rows:[]}}]
    }]
  });
  const wrapping=[...identifier].join(String.raw`\allowbreak{}`);
  assert.ok(report.includes(String.raw`\bfseries `+wrapping+String.raw`\par}`));
  assert.ok(report.includes(String.raw`\color{ink}\bfseries `+wrapping));
  assert.ok(report.includes(String.raw`\color{muted} `+wrapping));
  assert.ok(!report.includes(identifier));
});

test('reopening the PDF dialog before its previous close event preserves the new export',async()=>{
  class Control extends EventTarget{
    toggleAttribute(){}
  }
  const form=new Control(),dialog=new Control(),cancel=new Control(),submit=new Control(),status=new Control();
  const title={value:'',focus(){}},date={value:'',valueAsDate:new Date(),focus(){}};
  const plotStyle={value:'laboratory'};
  form.elements={namedItem:name=>({title,date,plotStyle})[name]};
  form.querySelector=()=>submit;
  const controls={'form':form,'[data-logbook-status]':status,'[data-logbook-cancel]':cancel};
  dialog.querySelector=selector=>controls[selector];
  dialog.showModal=()=>{dialog.open=true;};
  const closeEvents=[];
  dialog.close=()=>{dialog.open=false;closeEvents.push(()=>dialog.dispatchEvent(new Event('close')));};
  const trigger={closest:()=>null,focus(){}};
  const document={
    querySelector:selector=>({
      'meta[name="circuit-lab-pdf"]':{content:'./pdf/index.html'},
      '[data-logbook-dialog]':dialog,
      '[data-logbook-menu] summary':trigger
    })[selector],
    querySelectorAll:()=>[]
  };
  const jobs=[];
  const browser={
    GuidedLab:{document:()=>({experiment:'rc'})},
    LabModel:{CATALOG:[{id:'rc',name:'Circuito RC',day:1}]},
    LabPdfData:{prepare(_doc,choice,metadata,_progress,signal){
      jobs.push({choice,metadata,signal});
      return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
    }}
  };
  const source=fs.readFileSync(path.join(__dirname,'../lab-pdf-ui.js'),'utf8');
  vm.runInNewContext(source,{window:browser,document,location:{protocol:'https:'},navigator:{onLine:true},AbortController});
  const start=()=>form.dispatchEvent(new Event('submit',{cancelable:true}));
  browser.LabPdfUi.open('experiment',trigger);
  start();
  cancel.dispatchEvent(new Event('click'));
  browser.LabPdfUi.open('day',trigger);
  closeEvents.shift()();
  plotStyle.value='vtc';
  start();
  assert.equal(title.value,'Giornata 1');
  assert.deepEqual(jobs.map(job=>({...job.choice})),[{experiment:'rc'},{day:1}]);
  assert.deepEqual(jobs.map(job=>job.metadata.plotStyle),['laboratory','vtc']);
  assert.equal(jobs[0].signal.aborted,true);
  assert.equal(jobs[1].signal.aborted,false);
  assert.equal(submit.disabled,true);
  cancel.dispatchEvent(new Event('click'));
  await Promise.resolve();
  assert.equal(jobs[1].signal.aborted,true);
  assert.equal(submit.disabled,false);
});

test('one significant digit of sigma determines the decimal place of each associated reading',()=>{
  const result=window.ComparisonTable.reportData({xUnit:'Hz',yUnit:'dB',xScale:1,yScale:1,
    rows:[
      {x:100,observed:2.361,sigma:.0999,phase:-15.254,phaseSigma:.264},
      {x:200,observed:7.318,phase:-1e-5,phaseSigma:.059},
      {x:300,observed:5.233,sigma:.024,phase:-19.94}
    ]},{
      style:'academic',digits:1,uLabel:'σ',roundPhase:true,phaseULabel:'σ fase',phase:true,phaseModel:false
    });
  assert.deepEqual(Array.from(result.head).slice(2),['σ (dB)','Fase (°)','σ fase (°)']);
  assert.deepEqual(Array.from(result.rows[0]),['100','2,4','0,1','−15,3','0,3']);
  assert.deepEqual(Array.from(result.rows[1]),['200','7,318','','0,00','0,06']);
  assert.deepEqual(Array.from(result.rows[2]),['300','5,23','0,02','-19,94','']);
  const {value,uncertainty}=window.ComparisonTable.formatMeasurement(147,19,1);
  assert.equal(value,'150');
  assert.equal(uncertainty,'2e+1');
});

test('measurements that span pages have repeated column headers and retain the last row',()=>{
  const rows=Array.from({length:100},(_,i)=>[String(i+1),'0,5']);
  const source=window.LabPdf.compose({title:'Circuito RC',date:'2026-12-13',experiences:[{
    entry:{name:'Circuito RC'},schema:'schema-0.png',components:[],bench:[],analyses:[{
      title:'Misure RC',estimates:[],image:'analisi-0.png',table:{head:['t (ms)','Uscita (V)'],rows}
    }]
  }]});
  assert.match(source,/\\figura\{\.78\\linewidth\}\{82mm\}\{analisi-0\.png\}/);
  assert.match(source,/\\begin\{longtable\}[\s\S]*\\endfirsthead[\s\S]*\\endhead[\s\S]*100 & 0,5[\s\S]*\\end\{longtable\}/);
  assert.equal(source.match(/\\textbf\{Uscita\}/g)?.length,2);
});
