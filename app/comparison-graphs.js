/* Scientific plot inputs shared by the analysis workspace and the PDF report. */
(() => {
 'use strict';
 const D=window.ComparisonData,E=window.ExperimentComparison;
 function observations(format,points){
  const kind=format.kind;
  const currentCurve=D.currentKinds.includes(kind),charge=kind==='charge';
  const xUnit=currentCurve?'V':{time:'s',bode:'Hz',charge:'C',vtc:'Vpp',dc:['A','mA','µA'].includes(format.xUnit)?'A':'V'}[kind];
  const unit=currentCurve?'A':kind==='bode'?format.yUnit:kind==='vtc'?'Vpp':'V';
  return {xUnit,unit,kind,curve:[],channel:D.channelLabel(format),rows:points.map(row=>({
    ...row,observed:D.observedValue(kind,row),residual:null,residualStatus:'Modello da calcolare'
  }))};
 }
 function overlay(data,fit,model){
  const {kind}=data,transient=kind==='time',diode=kind==='diodeIV',charge=kind==='charge';
  const chart=E.chartData(data);
  const axes={densePreview:true,logX:kind==='bode',xUnit:data.xUnit,xLabel:({bode:'Frequenza',time:'Tempo',charge:'Carica iniettata',vtc:'Ampiezza di ingresso',diodeIV:'Tensione sul diodo',mosOutput:'Tensione drain–source',mosTransfer:'Tensione gate–source',dc:'Valore della sorgente'}[kind]||'Grandezza di ingresso'),yUnit:data.unit};
  const yLabel=data.channel||({bode:data.unit==='Ω'?'Modulo della transimpedenza':'Modulo del guadagno',vtc:'Ampiezza di uscita',charge:'Picco rispetto alla baseline',diodeIV:'Corrente del diodo',mosOutput:'Corrente di drain',mosTransfer:'Corrente di drain'}[kind]||'Tensione di uscita');
  const intervals=transient?480:1;
  const overlay=fit?chart.overlay.concat(Array.from({length:intervals+1},(_,i)=>{
   const x=fit.from+(fit.to-fit.from)*i/intervals;return {x,fit:fit.predict(x)};
  })).sort((a,b)=>a.x-b.x):chart.overlay;
  const main={...axes,yLabel,data:overlay,series:[
   {key:'observed',label:charge?'Picchi misurati − baseline':'Misure sperimentali',color:'#397ba5',points:true,line:false,sigmaKey:'sigma'},
   ...(fit?[{key:'fit',label:'Fit delle misure',color:'#b32932',sparse:true}]:[]),
   ...(model?[{key:'prediction',label:'Modello Circuit Lab',color:'#244d88',sparse:true,dash:fit?'6 4':undefined}]:[])
  ],logY:diode,noZero:kind==='bode'&&data.unit==='dB'};
  const residuals=chart.residual.map(row=>({...row,fitResidual:fit&&(!diode||row.observed>0)&&row.x>=fit.from&&row.x<=fit.to?row.observed-fit.predict(row.x):null}));
  const references=[...(model?[{key:'residual',label:'Misura − modello',color:'#244d88',role:'model'}]:[]),
   ...(fit?[{key:'fitResidual',label:'Misura − fit',color:'#b32932',role:'fit'}]:[])];
  return {axes,main,residuals,references};
 }
 function phase(data,axes){
  const measured=data.rows.filter(row=>Number.isFinite(row.phase));
  const points=measured.map(row=>({x:row.x,phaseMeasured:E.wrap(row.phase),phaseSigma:row.phaseSigma}));
  let prior;
  for(const row of data.curve){
   if(!Number.isFinite(row.phase))continue;
   const value=E.wrap(row.phase);
   if(prior!==undefined&&Math.abs(value-prior)>180)points.push({x:row.x,phaseModel:null});
   points.push({x:row.x,phaseModel:value});prior=value;
  }
  if(!points.length)return {measured,config:null};
  return {measured,config:{...axes,yUnit:'°',yLabel:'Fase',noZero:true,data:points.sort((a,b)=>a.x-b.x),series:[
   {key:'phaseMeasured',label:'Fase misurata',role:'data',color:'#397ba5',points:true,line:false,sigmaKey:'phaseSigma'},
   {key:'phaseModel',label:'Fase del modello',role:'model',color:'#244d88',sparse:true}
  ]}};
 }
 function captureOverlay(group){
  const data=[];
  const series=group.series.map(({label,points,index})=>{
   const key='trace'+index,sigmaKey=key+'Sigma';
   for(const {x,y,sigma} of points)data.push({x,[key]:y,[sigmaKey]:sigma});
   return {key,sigmaKey,label,role:'acquisition',color:index?'#a5521e':'#247297',points:true,
    line:group.kind==='time',dash:index?'5 3':undefined,sparse:true};
  });
  data.sort((a,b)=>a.x-b.x);
  const rawMin=data[0].x,rawMax=data.at(-1).x;
  const min=group.logX?Math.log(rawMin):rawMin,max=group.logX?Math.log(rawMax):rawMax;
  const pad=(max-min)*.045,from=group.logX?Math.exp:x=>x;
  return {xUnit:group.logX?'Hz':'s',yUnit:group.yUnit,xLabel:group.xLabel,yLabel:group.yLabel,
   logX:group.logX,noZero:group.logX,series,data,...(pad>0?{xRange:[from(min-pad),from(max+pad)]}:{})};
 }
 window.ComparisonGraphs={observations,overlay,phase,captureOverlay};
})();
