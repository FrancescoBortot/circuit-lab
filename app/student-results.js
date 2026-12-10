(() => {
 'use strict';
 const panels=new Map(),F=window.LabModel.format;
 for(const [free,selector] of [[false,'#appLayout .plot-bottom'],[true,'#freeWorkspace .free-results-bottom']]){
  const readout=document.querySelector(selector),details=document.createElement('details');
  const summary=document.createElement('summary'),measurements=document.createElement('section'),context=document.createElement('p'),box=document.createElement('div');
  const timeline=free?null:document.getElementById('timeline');
  const playback=timeline?.closest('.graph-playback');
  details.className='graph-details';summary.textContent='Misure del grafico';
  measurements.className='graph-measurements';context.className='graph-measurements-context';
  box.className='student-result-metrics';measurements.append(context,box);
  details.append(summary,measurements);
  if(timeline){
   details.append(playback);
   const stop=()=>document.dispatchEvent(new Event('student-plot-details-closed'));
   playback.addEventListener('toggle',()=>{if(!playback.open)stop();});
   details.addEventListener('toggle',()=>{if(!details.open){playback.open=false;stop();}});
  }
  readout.after(details);panels.set(free,{details,measurements,context,box,timeline,playback});
 }
 let queued=false;
 function update(){
  queued=false;
  const e=window.circuitEditor,free=e.active;
  const config=free?(e.result&&!e.busy&&!e.fieldError&&e.plot.data.length&&e.lastPlotAnalysis===e.doc.settings.analysis?e.plot.config:null):window.GuidedLab.plotSnapshot();
  const rows=window.StudentTools.readings(config?{...config,pulse:config.pulse||(free&&e.doc.settings.analysis==='time'?window.LabMeasurements.excitation(e.doc):null)}:null);
  const visible=config?.series?.filter(series=>series.visible!==false)??[];
  const trace=(visible.find(series=>series.key==='out')??visible[0])?.label;
  const time=config?.xUnit==='s';
  const {details,measurements,context,box,timeline,playback}=panels.get(free),key=JSON.stringify([trace,time,config?.yUnit,rows]);
  const hasPlayback=Boolean(timeline&&!timeline.hidden);
  details.hidden=!rows.length&&!hasPlayback;
  measurements.hidden=!rows.length;
  if(playback){playback.hidden=!hasPlayback;if(!hasPlayback)playback.open=false;}
  if(free){
   const estimates=document.getElementById('freeEstimatedValues');
   const status=e.busy?'Calcolo in corso.':e.result&&!e.fieldError&&e.doc.settings.analysis==='op'?'Le letture DC sono nella tabella dei risultati.':'Nessuna stima disponibile per l’analisi attuale.';
   const estimateKey=rows.length?key:status;
   if(estimates&&estimates.dataset.readingsKey!==estimateKey){
    estimates.dataset.readingsKey=estimateKey;
    const caption=document.createElement('p');caption.className='field-hint';caption.textContent=rows.length?'Dalla simulazione attuale':status;
    estimates.replaceChildren(caption,...rows.slice(0,4).map(row=>{
     const item=document.createElement('div'),label=document.createElement('span'),value=document.createElement('strong');
     item.className='summary-item';label.textContent=row.label;value.textContent=F(row.value,row.unit,5);item.append(label,value);return item;
    }));
   }
  }
  if(box.dataset.readingsKey===key)return;
  box.dataset.readingsKey=key;box.replaceChildren();
  context.textContent=trace?'Intera curva · '+trace:'Intera curva';
  const sections=time?[
   ['Livelli del segnale',rows.filter(row=>row.unit===config.yUnit)],
   ['Tempi e frequenze',rows.filter(row=>row.unit!==config.yUnit)]
  ]:[['',rows]];
  const suffix=' · '+trace;
  for(const [caption,entries] of sections){
   if(!entries.length)continue;
   const section=document.createElement('div'),list=document.createElement('ul');
   section.className='graph-metric-group';
   if(caption){const heading=document.createElement('h3');heading.textContent=caption;section.append(heading);}
   for(const row of entries){
    const item=document.createElement('li'),button=document.createElement('button'),title=document.createElement('span'),value=document.createElement('strong');
    const label=row.label.endsWith(suffix)?row.label.slice(0,-suffix.length):row.label;
    title.textContent=label==='Massimo assoluto'?'Massimo della traccia':label;
    value.textContent=F(row.value,row.unit,5);
    button.type='button';button.append(title,value);button.title='Porta il cursore al campione associato';
    button.addEventListener('click',()=>{
     if(free){if(!e.result||e.busy||e.fieldError)return;e.plot.inspectSample(row.index);}
     else window.GuidedLab.inspectSample(row.index);
    });
    item.append(button);list.append(item);
   }
   section.append(list);box.append(section);
  }
 }
 const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(update);}};for(const event of ['student-context-updated','circuit-lab-result'])document.addEventListener(event,schedule);const observer=new MutationObserver(schedule);for(const id of ['calculationStatus','freeResultStatus','freeFieldError'])observer.observe(document.getElementById(id),{childList:true,subtree:true,characterData:true});document.addEventListener('click',e=>{if(e.target.closest('[data-trace],[data-free-trace]')){schedule();document.dispatchEvent(new Event('student-plot-view'));}});document.addEventListener('change',e=>{if(e.target.matches('#freeQuantity,#freeDCX,#freePhysicalPart')){schedule();document.dispatchEvent(new Event('student-plot-view'));}});update();window.StudentResults={update};
})();
