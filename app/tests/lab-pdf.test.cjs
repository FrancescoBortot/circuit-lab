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
  assert.match(report,/\\graficoetabella\{analisi-0-0\.png\}\{108mm\}/);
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
