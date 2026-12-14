/* Capture the current session independently of the visible analysis dialog. */
(() => {
 'use strict';
 const D=window.ComparisonData,Workbook=window.LabXlsx,L=window.LabModel,Graphs=window.ComparisonGraphs;
 const Capture=window.LabCaptureModel;
 const labels={
  time:['t','Uscita'],bode:['f','G'],charge:['Carica','Picco − baseline'],
  vtc:['Ingresso','Uscita'],diodeIV:['Tensione','Corrente'],mosOutput:['V DS','Drain'],
  mosTransfer:['V GS','Drain'],dc:['Sorgente','Uscita']
 };
 const seriesLabels={observed:'Misure',prediction:'Modello',fit:'Fit',phaseMeasured:'Misure',phaseModel:'Modello'};
 const finite=Number.isFinite;
 const reportYUnit=format=>format.kind==='vtc'&&['V','mV','µV'].includes(format.yUnit)?format.yUnit+'pp':format.yUnit;
 const bytes=async svg=>new Uint8Array(await (await window.PlotExport.png(svg)).arrayBuffer());
 function componentsFor(context,entry,configured){
  const circuit=L.circuit(context);
  const rows=Workbook.components(circuit,configured,entry.id);
  if(!configured)return rows;
  const devices=new Map(circuit.components.map(component=>[component.id,component]));
  return rows.map(([name,value,unit])=>{
   const device=devices.get(name.split(' · ')[0]);
   if(device?.type==='M')return [name,device.polarity==='p'?'pMOS':'nMOS',null];
   if(device?.type==='Q')return [name,device.polarity==='p'?'PNP':'NPN',null];
   if(device?.type==='D'&&finite(device.is))return [name,'Iₛ = '+L.format(device.is,'A',4),null];
   if(device?.type==='U')return [name,({ideal:'Ideale',limited:'Con limiti',physical:'Fisico'})[value]||value,null];
   return [name,value,unit];
  });
 }
 function estimate(value,unit,uncertainty){
  if(!finite(value))return '';
  const {value:n,uncertainty:u}=window.ComparisonTable.formatMeasurement(value,uncertainty,1);
  return (u==='—'?n:n+' ± '+u)+(unit?' '+unit:'');
 }
 function estimatesFor(fit,kind){
  if(!fit)return [];
  if(kind==='time')return [
   ['Costante di tempo τ',estimate(fit.tau*1000,'ms',finite(fit.uTau)?fit.uTau*1000:null)],
   ['Frequenza di oscillazione',estimate(fit.frequency,'Hz',fit.uFrequency)],
   ['Tensione finale',estimate(fit.finalValue??fit.offset,'V',fit.uFinal??fit.uOffset)]
  ].filter(([,value])=>value);
  return [
   ['Pendenza',estimate(kind==='charge'?fit.slope*1e-12:fit.slope,kind==='diodeIV'?'1/V':kind==='charge'?'V/pC':'V/V')],
   [kind==='diodeIV'?'Intercetta ln(I/A)':'Intercetta',estimate(fit.intercept,kind==='diodeIV'?'':kind==='vtc'?'Vpp':'V')]
  ];
 }
 function tableFor(data,format,fit){
  const [xLabel,yLabel]=labels[data.kind];
  const yUnit=reportYUnit(format),xScale=D.X[format.xUnit],yScale=D.Y[format.yUnit];
  const rows=fit?data.rows.map(row=>({...row,estimated:row.x>=fit.from&&row.x<=fit.to&&
   (data.kind!=='diodeIV'||row.observed>0)?fit.predict(row.x):null})):data.rows;
  const has=key=>rows.some(row=>finite(row[key]));
  const extra=[];
  if(has('baseline'))extra.push({key:'y',label:'Picco originale',unit:yUnit,scale:yScale},
   {key:'baseline',label:'Baseline',unit:yUnit,scale:yScale});
  if(has('ch1'))extra.push({key:'ch1',label:'CH1 · A',unit:'V',scale:1},{key:'ch2',label:'CH2 · B',unit:'V',scale:1});
  return window.ComparisonTable.reportData({rows,xScale,yScale,xUnit:format.xUnit,yUnit},
   {style:'academic',digits:1,xLabel,yLabel:data.channel||(format.yUnit==='Ω'?'|Z|':yLabel),uLabel:'σ',uncertainty:has('sigma'),
    roundPhase:true,phaseULabel:'σ fase',
    fit:Boolean(fit),roundFit:true,phase:has('phase'),phaseUncertainty:has('phaseSigma'),phaseModel:false,extra});
 }
 async function picture(data,run,fit,format,plotStyle){
  const {axes,main,residuals,references}=Graphs.overlay(data,fit,data.curve.length>0);
  // Leave room for the first and last markers without including an unrelated sweep.
  const toAxis=axes.logX?Math.log:value=>value,fromAxis=axes.logX?Math.exp:value=>value;
  const [min,max]=data.rows.reduce(([min,max],row)=>{
   const x=toAxis(row.x);
   return [Math.min(min,x),Math.max(max,x)];
  },[Infinity,-Infinity]);
  const margin=(max-min)*.035;
  const xRange=[fromAxis(min-margin),fromAxis(max+margin)];
  const fields=run.presentation?.fields||{},bode=data.kind==='bode';
  const opts={style:plotStyle,compactReport:true,legendPosition:'bottom',preview:true};
  const xDisplay=axes.logX?undefined:{unit:format.xUnit,factor:D.X[format.xUnit]};
  const yDisplay=main.logY?undefined:{unit:reportYUnit(format),factor:D.Y[format.yUnit]};
  const items=[];
  const host=document.createElement('div');
  host.className='logbook-plot-staging';host.setAttribute('aria-hidden','true');
  document.body.append(host);
  const add=(config,options={})=>{
   const wrapper=document.createElement('div'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   wrapper.append(svg);host.append(wrapper);
   svg.id='logbook-plot-'+items.length;
   const plot=new window.LabPlot(svg,()=>{});
   config={...config,series:config.series.map(series=>({...series,label:seriesLabels[series.key]||series.label}))};
   items.push({svg,plot,series:config.series,xLabel:String(fields['data-cmp-graph-x']||''),xDisplay,...options});
   plot.set(config);
   return plot.domain.map(plot.fromDomain);
  };
  try{
   const hasValues=config=>config.series.some(series=>config.data.some(row=>
    finite(row[series.key])&&(!config.logY||row[series.key]>0)));
   // Phase and modulus use the same domain, including the observed frequencies.
   const phase=bode?Graphs.phase(data,{...axes,xRange}).config:null;
   const phaseOnly=bode&&fields['data-cmp-bode-view']==='phase'&&phase;
   if(!phaseOnly&&hasValues(main)){
    const yLabel=fields['data-cmp-graph-y']||data.channel||(bode&&data.unit!=='Ω'?'Guadagno':
     ['time','vtc','dc'].includes(data.kind)?'Uscita':main.yLabel);
    const domain=add({...main,xRange},{yLabel,yDisplay});
    if(!bode&&references.length){
     const traces=references.map(ref=>({...ref,label:references.length===1?'Residui':
      ref.role==='fit'?'Residui fit':'Residui modello'}));
     const residual=window.LabPlot.residualConfig(residuals,traces,{...axes,requireNormalized:true,xRange:domain});
     if(hasValues(residual))add(residual,{residual:true,yLabel:'Residui / σ'});
    }
    if(bode&&phase&&fields['data-cmp-bode-view']!=='magnitude')add({...phase,xRange:domain});
   }else if(phaseOnly)add(phase);
   const name=String(fields['data-cmp-graph-title']||'');
   return items.length?await bytes(window.PlotExport.build(items,name,opts)):null;
  }finally{
   for(const {plot} of items)plot.destroy();
   host.remove();
  }
 }
 async function capturePicture(group,plotStyle){
  const host=document.createElement('div'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  host.className='logbook-plot-staging';host.setAttribute('aria-hidden','true');
  host.append(svg);document.body.append(host);
  const plot=new window.LabPlot(svg,()=>{});
  try{
   const config=Graphs.captureOverlay(group);
   plot.set(config);
   const design=new Map(config.series.map(series=>['trace:'+series.key,{shape:series.dash?'square':'circle',
    ...(series.dash?{dash:'dash'}:{})}]));
   return await bytes(window.PlotExport.build([{svg,plot,series:config.series,
    xDisplay:group.logX?undefined:{unit:group.xUnit,factor:group.xFactor}}],
   '',{style:plotStyle,compactReport:true,legendPosition:'bottom',preview:true,design}));
  }finally{plot.destroy();host.remove();}
 }
 async function prepare(doc,choice,metadata,onProgress=()=>{},signal){
  const plotStyle=metadata.plotStyle==='vtc'?'vtc':'laboratory';
  const files={},experiences=[];
  const tasks=new window.CircuitTasks(),contexts=Workbook.experiences(doc,choice);
  const cancel=()=>tasks.cancel();
  signal?.addEventListener('abort',cancel,{once:true});
  try{
   for(const [index,{entry,doc:context,configured}] of contexts.entries()){
    signal?.throwIfAborted();
    onProgress(entry.name);
    const schema='schema-'+index+'.png';
    files[schema]=await bytes(window.GuidedLab.schematicForExport(context));
    const parts=componentsFor(context,entry,configured);
    const bench=Workbook.benchRows(context,entry),analyses=[];
    const readings=Capture.partialTables(context,entry.id),summaries=Capture.reportTables(context,entry.id);
    const groups=Capture.traceGroups(context,entry.id),grouped=new Set(groups.flatMap(group=>group.records||[])),overlays=[];
    const photos=Capture.photos(context,entry.id).map((photo,j)=>{
     const file='foto-'+index+'-'+j+'.jpg';files[file]=photo.bytes;
     return {file,title:photo.title||photo.name};
    });
    for(const [runIndex,run] of Workbook.runs(context,entry.id).entries()){
     signal?.throwIfAborted();
     const {points,format}=D.parse(run.raw,run.format),kind=format.kind;
     const channel=D.channelLabel(format);
     const modelStamp=window.StudyContext.stamp(context);
     const provenanceChanged=Boolean(run.modelStamp&&run.modelStamp!==modelStamp);
     const data=Graphs.observations(format,points);
     if(run.presentation?.modelCompared===modelStamp){
      // Only show a model the student actually compared in Analisi dati.
      try{
       const compared=await tasks.run('compareObservations',{doc:context,dataset:run});
       if(compared.stats.compared>0)Object.assign(data,compared);
      }catch{ /* The original measurements are still available. */ }
     }
     signal?.throwIfAborted();
     let fit,fitUnavailable=false;
     try{fit=Workbook.comparisonFit(run,points,format,point=>D.observedValue(kind,point),tasks);fit=await fit;}
     catch{fitUnavailable=true;}
     signal?.throwIfAborted();
     const imageName='analisi-'+index+'-'+runIndex+'.png';
     const png=grouped.has(run)&&!fit&&!data.curve.length?null:await picture(data,run,fit,format,plotStyle);
     if(png)files[imageName]=png;
     const fitScale=D.X[format.xUnit];
     const fitRange=fit?'Fit '+(fit.weighted?'pesato':'non pesato')+' · '+fit.count+' punti · '+
      [fit.from,fit.to].map(value=>window.LabPdf.quantity(value/fitScale,format.xUnit)).join(' – '):'';
     const view=run.presentation?.fields?.['data-cmp-bode-view'];
     const phase=data.rows.some(row=>finite(row.phase))||data.curve.some(row=>finite(row.phase));
     const label=kind==='bode'?(phase&&view!=='magnitude'?(view==='phase'?'Bode · Fase':'Bode · Modulo e fase'):'Bode'):
      kind==='vtc'?'VTC':Workbook.labels[kind];
     const title=[label,channel,run.name!=='I miei dati'?run.name:''].filter(Boolean).join(' · ');
     const note=[fitRange,fitUnavailable?'Fit non disponibile per l’intervallo selezionato.':'',
      provenanceChanged?'Configurazione del circuito modificata dopo l’acquisizione.':'',
      !png&&kind==='diodeIV'?'La scala logaritmica richiede correnti positive.':''].filter(Boolean).join(' ');
     if(format.captureRanges||format.captureAmplitudes){
      const meta=format.captureRanges,raw=D.csvRows(run.raw,';').rows.slice(1);
      const head=['Punto',...(format.captureAmplitudes||[]).map((unit,i)=>(i?'Vpp OUT':'Vpp IN')+' ('+unit+')'),...(meta?.labels||[])];
      readings.push({title,head,rows:raw.map((row,i)=>[i+1,...(format.captureAmplitudes?row.slice(5,7):[]),
       ...(meta?row.slice(meta.start,meta.start+meta.labels.length):[])])});
     }
     analyses.push({title,conditions:run.conditions,estimates:estimatesFor(fit,kind),image:png?imageName:null,
      note,table:tableFor(data,format,fit)});
    }
    for(const [j,group] of groups.entries()){
     signal?.throwIfAborted();
     const file='tracce-'+index+'-'+j+'.png';
     files[file]=await capturePicture(group,plotStyle);overlays.push({title:group.title,file});
    }
    experiences.push({entry,schema,components:parts,bench,analyses,summaries,overlays,readings,photos});
   }
   signal?.throwIfAborted();
   return {source:window.LabPdf.compose({...metadata,day:choice.day,experiences}),files};
  }finally{signal?.removeEventListener('abort',cancel);}
 }
 window.LabPdfData={prepare};
})();
