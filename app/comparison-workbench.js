/* Data-to-model workflow, shared by every guided circuit and the free editor. */
(() => {
 'use strict';const D=window.ComparisonData,E=window.ExperimentComparison,L=window.LabModel,M=window.FreeModel,C=window.StudyContext,esc=window.LabFiles.esc;
 const owner=()=>window.circuitEditor?.active?window.circuitEditor:window.GuidedLab;
 const current=()=>window.circuitEditor?.active?M.clone(window.circuitEditor.doc):window.GuidedLab.document();
 const key=(doc,kind,channel)=>(doc.mode==='free'?'free':doc.experiment)+':'+kind+(channel?':'+channel:'');
 const commit=(doc,study)=>{const next=M.clone(doc);next.comparisonStudy=study;if(doc.mode==='free'){M.parse(M.serialize(next));const editor=window.circuitEditor;editor.doc=next;editor.persist();}else window.GuidedLab.updateStudies({comparisonStudy:study});};
 const panels=new Map();
 let idSequence=0;
 const projectIdentity=doc=>doc.mode==='free'?'free:'+window.circuitEditor.projectEpoch:'guided:'+doc.session?.id+':'+doc.experiment;
 function open({record,review=false}={}){
 const origin=projectIdentity(current()),existing=panels.get(origin);
 if(existing?.open){
  window.StudentDock?.activate(existing);
  if(record)existing.selectSavedRecord(record);
  if(review)existing.showCaptureReview();
  return;
 }
 const text=owner().snapshot();if(!text)return;
 const initial=JSON.parse(text),params=initial.mode==='free'?null:initial.circuits[L.CATALOG.find(c=>c.id===initial.experiment).type];
 const dialog=document.createElement('dialog'),suffix=panels.size?'-'+(++idSequence):'';
 dialog.className='workbench-dialog comparison-dialog';dialog.dataset.studentNoExpand='';
 dialog.setAttribute('aria-labelledby','comparisonTitle'+suffix);panels.set(origin,dialog);

 const precision=params?.type==='precision-rectifier',bridge=params?.type==='bridge-rectifier';
 dialog.innerHTML=`<div class="dialog-heading"><h2 id="comparisonTitle">Confronta misure raccolte in laboratorio</h2><button type="button" data-cmp-fullscreen aria-pressed="false">Schermo intero</button><button data-cmp-close aria-label="Chiudi confronto dati">×</button></div><div class="comparison-fields"><label>Tipo di confronto<select data-cmp-kind>${(L.semiconductor.is(params)?L.analyses(params).filter(([key])=>key!=='xy'):[['time','Transitorio · OUT rispetto a GND'],['bode','Bode · guadagno e fase'],['charge','Carica · picco rispetto alla baseline'],['vtc','VTC · ampiezze Vpp'],...(initial.mode==='free'?[['dc','Scansione DC']]:[])]).map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select></label>${precision?'<label>Nodo misurato<select data-cmp-node><option value="">OUT · U1</option><option value="v2">V₂</option><option value="aux">Vₒ′ · U2</option></select></label>':''}${bridge?'<label>Dati del ponte<select data-cmp-bridge><option value="difference">Una colonna Vᴮ − Vᴬ</option><option value="pair">Due canali · CH1 su A, CH2 su B</option></select></label>':''}<label>Nome dei dati<input data-cmp-name maxlength="120" value="I miei dati"></label><label>Condizioni della misura<input data-cmp-conditions maxlength="500" placeholder="Segnale, frequenza, sonde, accoppiamento…"></label><label>Apri CSV<input type="file" data-cmp-file accept=".csv,.txt,.tsv,text/plain,text/csv"></label></div><textarea data-cmp-raw aria-label="Dati sperimentali CSV" placeholder="tempo_ms;tensione_V;u_V&#10;0;0;0.01&#10;1;3.16;0.01"></textarea><p data-cmp-instrument hidden role="status"></p><div class="comparison-fields"><label><input data-cmp-header type="checkbox" checked> Prima riga con intestazioni</label><label>Separatore<select data-cmp-delimiter><option value="auto">Automatico</option><option value=";">Punto e virgola</option><option value=",">Virgola</option><option value="tab">Tab</option></select></label><label>Decimali<select data-cmp-decimal><option value=".">Punto</option><option value=",">Virgola</option></select></label><label>Colonna asse X<input data-cmp-x type="number" min="1" max="41" value="1"></label><label><span data-cmp-y-label>Colonna misura</span><input data-cmp-y type="number" min="1" max="41" value="2"></label><label><span data-cmp-sigma-label>Colonna u standard (opzionale)</span><input data-cmp-sigma type="number" min="1" max="41"></label>${bridge?'<label data-cmp-pair hidden>Colonna CH1 · A<input data-cmp-subtract type="number" min="1" max="41" value="2"></label><label data-cmp-pair hidden>Unità CH1<select data-cmp-subtract-unit><option>V</option><option>mV</option><option>µV</option></select></label>':''}<label data-phase-field>Colonna fase (gradi, opzionale)<input data-cmp-phase type="number" min="1" max="41"></label><label data-phase-field>Colonna u fase (gradi, opzionale)<input data-cmp-phase-sigma type="number" min="1" max="40"></label><label>Unità X<select data-cmp-xunit></select></label><label><span data-cmp-yunit-label>Unità misura</span><select data-cmp-yunit></select></label><label>Ai fronti esatti<select data-cmp-side><option value="right">Valore subito dopo il fronte</option><option value="left">Valore subito prima del fronte</option></select></label></div><label><input type="checkbox" data-cmp-independent> Dichiaro indipendenti le incertezze standard inserite (contributi comuni non inclusi).</label><div data-cmp-baseline-fields hidden><div class="comparison-baseline-controls"><label>Tensione di uscita nel CSV<select data-cmp-reference><option value="relative">Picco già riferito alla baseline · ΔV</option><option value="absolute">Massimo assoluto Vmax + colonna baseline</option></select></label><label>Colonna baseline (stessa unità di Vmax)<input data-cmp-baseline type="number" min="1" max="41" step="1" disabled></label></div><p class="field-hint">Confrontiamo ΔV = Vmax − Vbase. Il CSV originale resta conservato. L’eventuale colonna u deve contenere l’incertezza di ΔV, includendo la baseline e le sue correlazioni.</p></div><p class="comparison-kind-note"></p><div class="flow-actions"><button data-cmp-import>Controlla e salva i miei dati</button><button data-cmp-run>Confronta col modello attuale</button><button data-cmp-csv disabled>CSV confronto</button><button data-cmp-report disabled>Relazione HTML</button><button data-cmp-png disabled>Grafici PNG</button><button data-cmp-svg disabled>Grafici SVG</button><button type="button" data-cmp-source disabled>Codice grafico</button><button type="button" data-cmp-a4 disabled>Relazione A4</button><button data-cmp-original disabled>CSV originale</button></div><p data-cmp-status role="status"></p><div data-cmp-summary></div><div class="comparison-plot"><svg data-cmp-plot="main" id="comparisonPlot" aria-label="Dati misurati e modello teorico"></svg></div><div class="comparison-plot"><svg data-cmp-plot="residual" id="comparisonResidualPlot" aria-label="Residui misura meno modello"></svg></div><div class="comparison-plot" data-cmp-phase-panel hidden><svg data-cmp-plot="phase" id="comparisonPhasePlot" aria-label="Fase misurata e fase del modello"></svg></div><div class="comparison-plot" data-cmp-phase-panel data-comparison-residual hidden><svg data-cmp-plot="phaseResidual" id="comparisonPhaseResidualPlot" aria-label="Scarti della fase"></svg></div><div class="comparison-table"></div>`;
 const contextLabel=document.createElement('p');contextLabel.className='comparison-context';contextLabel.textContent='Circuito: '+(initial.mode==='free'?initial.name:window.LabModel.CATALOG.find(c=>c.id===initial.experiment).name)+' · Le misure sono confrontate con i parametri attuali di questo circuito.';dialog.querySelector('.dialog-heading').after(contextLabel);const help=document.createElement('details');help.className='comparison-extra comparison-help';help.innerHTML='<summary>Quale confronto usare?</summary><p><strong>Questo pannello:</strong> confronta le tue misure con il modello del circuito attuale. Puoi adattare le misure con modelli lineari, esponenziali RC e oscillatori smorzati RLC a seconda dell’analisi. I dati restano nel progetto JSON.</p><p><strong>Confronto tra simulazioni:</strong> sovrappone curve calcolate in condizioni diverse; non importa misure.</p><p><strong>Fit RC:</strong> stima τ o la frequenza di taglio dalle misure RC, con residui e incertezze. Lo studio RC include anche il bilancio d’incertezza e i riferimenti teorici.</p><button data-open-rc>Apri lo studio specifico RC</button>';help.querySelector('button').addEventListener('click',()=>dialog.close());dialog.querySelector('.dialog-heading').after(help);for(const el of dialog.querySelectorAll('[id]'))el.id+=suffix;document.body.append(dialog);const $=s=>dialog.querySelector(s),tasks=new window.CircuitTasks();let dataset=null,result=null,resultDoc=null,revision=0,fileTicket=0,originalRaw=null,displayedRaw=null,wasInstrument=false;
 const shelf=document.createElement('div');shelf.className='comparison-shelf';
 shelf.innerHTML=`
  <label hidden>Usa le misure registrate<select data-cmp-capture></select></label>
  <button type="button" data-cmp-new>Incolla o apri CSV</button>
  <label hidden>Confronti salvati<select data-cmp-collection></select></label>
  <details class="comparison-record-actions" hidden>
   <summary>Azioni</summary>
   <button type="button" data-cmp-duplicate>Duplica confronto</button>
  </details>`;
 contextLabel.after(shelf);
 const captureReview=document.createElement('details');captureReview.className='capture-tables comparison-capture-review';
 const reviewHeading=document.createElement('summary');reviewHeading.textContent='Riepiloghi e tracce della raccolta';
 const reviewContent=document.createElement('div');captureReview.append(reviewHeading,reviewContent);shelf.after(captureReview);
 const reviewPlots=[];captureReview.hidden=true;
 function clearReview(){
  for(const plot of reviewPlots.splice(0))plot.destroy();
  reviewContent.replaceChildren();
 }
 function refreshReview(){
  clearReview();
  const doc=current();
  if(!sameContext()||doc.mode==='free'){captureReview.hidden=true;return;}
  const tables=window.LabCaptureModel.reportTables(doc,doc.experiment);
  const groups=window.LabCaptureModel.traceGroups(doc,doc.experiment);
  captureReview.hidden=!tables.length&&!groups.length;
  for(const table of tables)reviewContent.append(window.ComparisonTable.captureTable(table));
  if(captureReview.open)for(const [index,group] of groups.entries()){
   const section=document.createElement('section'),title=document.createElement('h3');
   title.textContent=group.title;section.append(title);reviewContent.append(section);
   const config=window.ComparisonGraphs.captureOverlay(group),legend=document.createElement('ul');
   legend.className='capture-trace-legend';legend.setAttribute('aria-label','Tracce disponibili');
   for(const trace of config.series){
    const item=document.createElement('li'),stroke=document.createElement('span');
    stroke.style.setProperty('--trace-color',trace.color);stroke.classList.toggle('dashed',Boolean(trace.dash));
    item.append(stroke,trace.label);legend.append(item);
   }
   section.append(legend);
   const host=document.createElement('div');host.className='comparison-plot';section.append(host);
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.id='comparison-capture-plot'+suffix+'-'+index;svg.setAttribute('aria-label',group.title);host.append(svg);
   const chart=new window.LabPlot(svg,()=>{});reviewPlots.push(chart);
   chart.set(config);chart.controls.querySelector('[data-ref-trace]')?.remove();
  }
 }
 captureReview.addEventListener('toggle',refreshReview);
 dialog.showCaptureReview=()=>{captureReview.open=true;refreshReview();
  const pending=shelf.querySelector('[data-cmp-partial]');if(captureReview.hidden&&pending&&!pending.hidden)pending.open=true;
  const body=captureReview.closest('.comparison-stage-body');if(body)body.scrollTop=0;
 };
 let recordId=null,presentationTimer;
 const newId=base=>base+':run-'+(crypto.randomUUID?.()||Date.now().toString(36));
 const baseKey=()=>key(current(),$('[data-cmp-kind]').value,target());
 function shelfOptions(){
  const captureModel=window.LabCaptureModel,doc=current(),select=$('[data-cmp-collection]');
  const entries=D.collections(doc.comparisonStudy,baseKey()).filter(([id])=>!captureModel.isCapture(id));
  const empty=document.createElement('option');empty.textContent='Nuovo confronto';empty.value='';
  select.replaceChildren(empty,...entries.map(([value,entry])=>{
   const option=document.createElement('option');option.value=value;option.textContent=entry.name;return option;
  }));
  select.value=entries.some(([id])=>id===recordId)?recordId:'';
  select.closest('label').hidden=!entries.length;
  $('.comparison-record-actions').open=false;
  const capture=$('[data-cmp-capture]');
  const id=doc.mode==='free'?null:doc.experiment;
  const recorded=Object.entries(doc.comparisonStudy?.records||{}).filter(([key])=>id&&
   key.startsWith(id+':')&&captureModel.isCapture(key));
  const choice=(value,label)=>Object.assign(document.createElement('option'),{value,textContent:label});
  capture.replaceChildren(choice('',recorded.length?'Scegli una prova':'Nessuna serie disponibile'),
   ...recorded.map(([value,entry])=>choice(value,entry.name)));
  capture.closest('label').hidden=!recorded.length;
  capture.value=recorded.some(([value])=>value===recordId)?recordId:'';
  const partial=doc.mode==='free'?[]:captureModel.partialTables(doc,id);
  const pending=shelf.querySelector('[data-cmp-partial]')||document.createElement('details');
  pending.dataset.cmpPartial='';pending.hidden=!partial.length;
  pending.replaceChildren();
  if(partial.length){
   const heading=document.createElement('summary');heading.textContent='Letture parziali';pending.append(heading);
   for(const {title,head,rows} of partial){
    const section=document.createElement('div'),label=document.createElement('strong');
    label.textContent=title;section.append(label);
    const table=document.createElement('table'),thead=document.createElement('thead'),body=document.createElement('tbody');
    const header=document.createElement('tr');thead.append(header);
    for(const text of head){const th=document.createElement('th');th.scope='col';th.textContent=text;header.append(th);}
    for(const row of rows){
     const line=document.createElement('tr');
     for(const value of row){const cell=document.createElement('td');cell.textContent=value??'';line.append(cell);}
     body.append(line);
    }
    table.append(thead,body);
    section.append(table);pending.append(section);
   }
  }
  if(!pending.isConnected)shelf.append(pending);
 }
 function modelSnapshot(doc){
  return JSON.stringify(doc.mode==='free'?{components:doc.components,wires:doc.wires,probes:doc.probes,settings:doc.settings}:
   {experiment:doc.experiment,parameters:doc.circuits[L.CATALOG.find(c=>c.id===doc.experiment).type]});
 }
 const plot=new window.LabPlot($('[data-cmp-plot="main"]'),()=>{}),residual=new window.LabPlot($('[data-cmp-plot="residual"]'),()=>{});
 const phasePlot=new window.LabPlot($('[data-cmp-plot="phase"]'),()=>{}),phaseResidual=new window.LabPlot($('[data-cmp-plot="phaseResidual"]'),()=>{});
 const viewOptions=document.createElement('label');viewOptions.className='comparison-bode-view';viewOptions.hidden=true;
 viewOptions.innerHTML='Mostra nel Bode <select data-cmp-bode-view><option value="both">Modulo e fase</option><option value="magnitude">Solo modulo</option><option value="phase">Solo fase</option></select>';
 $('[data-cmp-summary]').before(viewOptions);
 const showPlot=(panel,show)=>{panel.svg.parentElement.hidden=!show;panel.controls.hidden=!show;};
 function bodeVisibility(){
  const bode=dataset?.format.kind==='bode',view=$('[data-cmp-bode-view]').value;
  viewOptions.hidden=!bode;
  showPlot(plot,plot.data.length>0&&(!bode||view!=='phase'));
  showPlot(residual,residual.data.length>0&&(!bode||view!=='phase'));
  showPlot(phasePlot,bode&&view!=='magnitude'&&phasePlot.data.length>0);
  showPlot(phaseResidual,bode&&view!=='magnitude'&&phaseResidual.data.length>0);
 }
 function drawPhase(data,axes){
  const domain=plot.domain.map(plot.fromDomain);
  const {measured,config:phase}=window.ComparisonGraphs.phase(data,{...axes,xRange:domain});
  if(!phase){phasePlot.clear();phaseResidual.clear();return;}
  phasePlot.set(phase);
  const config=window.LabPlot.residualConfig(measured.map(row=>({...row,sigma:row.phaseSigma})),
   [{key:'phaseResidual',label:'Misura − modello (fase)',color:'#244d88',role:'model'}],
   {...axes,xRange:domain,yUnit:'°',requireNormalized:true});
  if(config.data.some(row=>Number.isFinite(row.phaseResidual)))phaseResidual.set({...config,yLabel:'Scarto di fase / u'});
  else phaseResidual.clear();
 }
 const exporter=window.PlotExport,exportChoices=exporter.addControls($('[data-cmp-png]'),true,graphExport,true);
 const fitAxes={time:{xUnit:'s',unit:'V'},vtc:{xUnit:'Vpp',unit:'Vpp'},charge:{xUnit:'C',unit:'V'},diodeIV:{xUnit:'V',unit:'A'}};
 const fitControls=document.createElement('div');fitControls.className='comparison-fit-controls';fitControls.hidden=true;
 fitControls.innerHTML='<label><input type="checkbox" data-cmp-fit> <span data-cmp-fit-label>Fit lineare delle misure</span></label><label data-fit-time>Modello del fit <select data-cmp-fit-kind><option value="exponential">Esponenziale RC</option><option value="damped">Oscillazione smorzata RLC</option></select></label><label><span data-cmp-fit-from-label>Da</span> <input data-cmp-fit-min inputmode="decimal" placeholder="Prima misura" disabled></label><label><span data-cmp-fit-unit>Fino a (Vpp)</span> <input data-cmp-fit-max inputmode="decimal" placeholder="Ultima misura" disabled></label><p data-cmp-fit-note role="status"></p>';
 $('[data-cmp-summary]').before(fitControls);
 const mappingLine=document.createElement('p');mappingLine.className='comparison-mapping';mappingLine.setAttribute('data-cmp-mapping','');$('[data-cmp-summary]').before(mappingLine);
 const previewCount=document.createElement('span');
 const residualNote=document.createElement('p');residualNote.className='field-hint';residualNote.setAttribute('data-cmp-residual-note','');$('[data-cmp-plot="residual"]').closest('.comparison-plot').after(residualNote);
 let fit=null,wizard,transientJob=null;
 const fitTasks=new window.CircuitTasks();
 function fitTransient(points,options){
  if(points.length<=1000)return window.ComparisonFits.transient(points,options);
  const signature=JSON.stringify(options),raw=dataset.raw;
  if(transientJob?.signature===signature&&transientJob.raw===raw){
   if(transientJob.error)throw transientJob.error;
   return transientJob.result;
  }
  const job={signature,raw,result:null};transientJob=job;
  fitTasks.run('fitObservations',{points,fitOptions:options}).then(value=>{
   if(transientJob!==job)return;
   job.result={...value,predict:x=>window.ComparisonFits.evaluate(value,x)};drawPlots();
  }).catch(error=>{
   if(transientJob!==job||error.name==='AbortError')return;
   job.error=error;drawPlots();
  });
  return null;
 }

 const rangePrefix='diodeFit'+suffix;
 fitControls.insertAdjacentHTML('beforeend',window.FitRange.markup(rangePrefix));
 let fitWindow=null,fitWindowDataset=null,positiveDiodePoints=[];
 const diodeBoundaries=()=>['min','max'].map(key=>{
  const text=$('[data-cmp-fit-'+key+']').value.trim();
  return text?Number(text.replace(',','.')):null;
 });
 const setupDiodeFitWindow=()=>{
  fitWindow??=new window.FitRange(rangePrefix,{
   fields:[$('[data-cmp-fit-min]'),$('[data-cmp-fit-max]')],read:diodeBoundaries,
   write:(i,v)=>{$('[data-cmp-fit-'+(i?'max':'min')+']').value=v;},
   format:x=>L.format(x,'V',5),
   commit:()=>{drawPlots();schedulePresentation();}
  });
 };
 const presentationSelector='[data-cmp-fit],[data-cmp-fit-kind],[data-cmp-fit-min],[data-cmp-fit-max],[data-cmp-graph-title],[data-cmp-graph-x],[data-cmp-graph-y],[data-cmp-bode-view],'+
  '[data-plot-style],[data-plot-layout],[data-plot-content],[data-plot-legend],[data-plot-legend-title],[data-plot-legend-position],[data-plot-legend-note],'+
  '.table-fields input,.table-fields select,[data-table-per-page]';
 let presentationDefaults=null;
 function readPresentation(){
  const fields={};
  for(const node of dialog.querySelectorAll(presentationSelector)){
   if(!node.matches("input,select"))continue;
   const attr=node.getAttributeNames().find(name=>/^data-(cmp|plot|table)-/.test(name));
   if(attr)fields[attr]=node.type==='checkbox'?node.checked:node.value;
  }
  const modelCompared=result?.modelStamp||dataset?.presentation?.modelCompared;
  return {fields,plot:exporter.capture(exportChoices),...(modelCompared?{modelCompared}:{})};
 }
 function restorePresentation(state){
  const values={...presentationDefaults?.fields,...state?.fields};
  for(const node of dialog.querySelectorAll(presentationSelector)){
   if(!node.matches("input,select"))continue;
   const attr=node.getAttributeNames().find(name=>/^data-(cmp|plot|table)-/.test(name)),value=values[attr];
   if(node.type==='checkbox'&&typeof value==='boolean')node.checked=value;
   else if(typeof value==='string'&&(node.tagName!=='SELECT'||[...node.options].some(option=>option.value===value)))node.value=value;
  }
  exporter.restore(exportChoices,state?.plot);
 }
 function savePresentation(){
  clearTimeout(presentationTimer);
  if(!presentationDefaults||!dataset||!recordId||!sameContext())return;
  const presentation=readPresentation();
  if(JSON.stringify(presentation)===JSON.stringify(dataset.presentation||presentationDefaults))return;
  const doc=current(),study=M.clone(doc.comparisonStudy),saved=study?.records[recordId];
  if(!saved||saved.raw!==dataset.raw||JSON.stringify(saved.format)!==JSON.stringify(dataset.format))return;
  const next={...saved,presentation};
  study.records[recordId]=next;D.validateStudy(study);commit(doc,study);dataset=next;
 }
 function schedulePresentation(){
  clearTimeout(presentationTimer);
  if(dataset&&sameContext())presentationTimer=setTimeout(()=>{
   try{savePresentation();}catch(error){status(error.message,true);}
  },400);
 }
 const fullButton=$('[data-cmp-fullscreen]');
 let ownsFullscreen=false;
 function fullState(value){
  dialog.classList.toggle('comparison-fullscreen',value);
  fullButton.textContent=value?'Esci da schermo intero':'Schermo intero';
  fullButton.setAttribute('aria-pressed',String(value));
  wizard?.refreshGraph();
 }
 function leaveFullscreen(){
  fullState(false);
  if(ownsFullscreen&&document.fullscreenElement)document.exitFullscreen?.()?.catch(()=>{});
  ownsFullscreen=false;
 }
 async function toggleFullscreen(){
  if(dialog.classList.contains('comparison-fullscreen')){leaveFullscreen();return;}
  fullState(true);
  if(!document.fullscreenElement&&document.documentElement.requestFullscreen){
   try{
    await document.documentElement.requestFullscreen();
    ownsFullscreen=true;
    if(!dialog.open||!dialog.classList.contains('comparison-fullscreen'))leaveFullscreen();
   }catch{/* The viewport layout also works without native fullscreen. */}
  }
 }
 function fullscreenChanged(){if(ownsFullscreen&&!document.fullscreenElement)leaveFullscreen();}
 fullButton.addEventListener('click',toggleFullscreen);
 dialog.addEventListener('student-tool-minimize',leaveFullscreen);
 document.addEventListener('fullscreenchange',fullscreenChanged);
 dialog.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!event.defaultPrevented&&dialog.classList.contains('comparison-fullscreen')){
   event.preventDefault();event.stopPropagation();leaveFullscreen();fullButton.focus();
  }
 });
 const sameContext=()=>projectIdentity(current())===origin;
 function requireContext(){if(!sameContext())throw Error('Questo pannello appartiene a un’altra esperienza o progetto. Torna al circuito indicato oppure chiudi il pannello e riaprilo. La bozza è conservata.');}
 // A textarea normalizes CRLF. Retain the exact file text until it is edited.
 const rawValue=()=>originalRaw!==null&&$('[data-cmp-raw]').value===displayedRaw?originalRaw:$('[data-cmp-raw]').value;
 function setRaw(value){originalRaw=value;$('[data-cmp-raw]').value=value;displayedRaw=$('[data-cmp-raw]').value;}
 function detectInstrument(){
  const note=$('[data-cmp-instrument]'),locked=['header','delimiter','decimal','x','y','sigma','phase','phase-sigma','xunit','yunit','kind'];
  for(const n of locked)$('[data-cmp-'+n+']').disabled=false;
  note.hidden=true;note.textContent='';const raw=rawValue();let parsed=null;
  if(raw.trim())parsed=D.instrumentRows(D.csvRows(raw));
  if(parsed&&paired())throw Error('Il CSV Tektronix contiene una sola traccia. Scegli un CSV con tempo, CH1 e CH2 sincronizzati.');
  if(parsed&&![...$('[data-cmp-kind]').options].some(option=>option.value==='time'))throw Error('Questa esperienza richiede una tabella di tensioni e correnti.');
  if(!parsed){if(wasInstrument){for(const[n,v]of [['delimiter','auto'],['decimal','.'],['x','1'],['y','2'],['sigma',''],['phase','']])$('[data-cmp-'+n+']').value=v;$('[data-cmp-header]').checked=true;}wasInstrument=false;return;}
  wasInstrument=true;$('[data-cmp-kind]').value='time';$('[data-cmp-xunit]').innerHTML=D.xUnits('time').map(u=>`<option>${u}</option>`).join('');$('[data-cmp-yunit]').innerHTML=D.yUnits('time').map(u=>`<option>${u}</option>`).join('');
  for(const[n,v]of [['delimiter',','],['decimal','.'],['x','4'],['y','5'],['sigma',''],['phase',''],['phase-sigma',''],['xunit','s'],['yunit','V']])$('[data-cmp-'+n+']').value=v;
  $('[data-cmp-header]').checked=false;for(const n of locked)$('[data-cmp-'+n+']').disabled=true;
  note.hidden=false;note.textContent=window.RCAnalysis.instrumentSummary(parsed)+' Importa il canale che hai misurato su OUT rispetto a GND; il numero CH non identifica il nodo del circuito.';
  $('.comparison-kind-note').textContent='Traccia nel tempo: verifica segnale, nodo misurato e origine temporale prima del confronto con OUT.';
 }
 function status(message,error=false){
  const available=Boolean(dataset)&&sameContext();
  const actions=$('.comparison-record-actions');
  actions.hidden=!available;
  if(!available)actions.open=false;
  $('[data-cmp-run]').disabled=!available||Boolean(dataset?.format.captureObservationsOnly);$('[data-cmp-import]').disabled=Boolean(dataset)||!sameContext();
  $('[data-cmp-import]').hidden=Boolean(dataset);
  $('[data-cmp-run]').textContent=result?'Ricalcola confronto':'Confronta col modello attuale';
  $('[data-cmp-status]').textContent=message;$('[data-cmp-status]').classList.toggle('field-error',error);
  const count=available?measurements().filter(row=>row.sigma>0).length:0;
  mappingLine.hidden=!available;
  mappingLine.textContent=available?dataset.name+' · '+(count?count+' misure con incertezza standard positiva':'Nessuna incertezza standard associata'):'';
  mappingLine.append(previewCount);
  const kind=dataset?.format.kind;fitControls.hidden=!available||!Object.hasOwn(fitAxes,kind);
  const fitUnit=kind==='time'?dataset.format.xUnit:({charge:'pC',diodeIV:'V',vtc:'Vpp'}[kind]||'Vpp');
  $('[data-cmp-fit-unit]').textContent='Fino a ('+fitUnit+')';
  $('[data-cmp-fit-from-label]').textContent='Da ('+fitUnit+')';
  $('[data-fit-time]').hidden=kind!=='time';
  $('[data-cmp-fit-label]').textContent=kind==='time'?'Adatta le misure':kind==='diodeIV'?'Fit semilogaritmico delle misure':'Fit lineare delle misure';
 }
 function clearResult(){revision++;tasks.cancel();transientJob=null;fitTasks.cancel();result=null;resultDoc=null;fit=null;fitControls.hidden=true;mappingLine.hidden=true;residualNote.textContent='';for(const s of ['csv','report','png','svg','source','a4'])$('[data-cmp-'+s+']').disabled=true;plot.clear();residual.clear();phasePlot.clear();phaseResidual.clear();bodeVisibility();$('.comparison-table').replaceChildren();$('[data-cmp-summary]').replaceChildren();}
 let parsedObservations;
 function measurements(){
  if(dataset.points)return dataset.points;
  const format=JSON.stringify(dataset.format);
  if(parsedObservations?.raw!==dataset.raw||parsedObservations?.format!==format)
   parsedObservations={raw:dataset.raw,format,points:D.parse(dataset.raw,dataset.format).points};
  return parsedObservations.points;
 }
 const target=()=>precision?$('[data-cmp-node]').value:'';
 const paired=()=>bridge&&$('[data-cmp-bridge]').value==='pair';
 function bridgeControls(){
  if(!bridge)return;
  for(const field of dialog.querySelectorAll('[data-cmp-pair]'))field.hidden=!paired();
  $('[data-cmp-y-label]').textContent=paired()?'Colonna CH2 · B':'Colonna misura';
  $('[data-cmp-yunit-label]').textContent=paired()?'Unità CH2':'Unità misura';
  $('[data-cmp-raw]').placeholder=paired()?'tempo_ms;CH1_A_V;CH2_B_V\n0;0,7;-0,7':'tempo_ms;VB_meno_VA_V\n0;-1.4';
  $('.comparison-kind-note').textContent=paired()?'Le colonne CH1 e CH2 devono riferirsi agli stessi istanti. Per la differenza si sottrae CH1 da CH2.':'Indica la colonna Vᴮ − Vᴬ, calcolata come CH2 − CH1 con CH1 su A e CH2 su B.';

  $('[data-cmp-sigma-label]').textContent=paired()?'Colonna u di Vᴮ − Vᴬ (opzionale)':'Colonna u standard (opzionale)';
 }
 function baselineControls(){$('[data-cmp-baseline-fields]').hidden=$('[data-cmp-kind]').value!=='charge';$('[data-cmp-baseline]').disabled=$('[data-cmp-reference]').value!=='absolute';}
 function options(){if($('[data-cmp-kind]').value==='charge'&&$('[data-cmp-reference]').value==='absolute'&&!$('[data-cmp-baseline]').value.trim())throw Error('Seleziona la colonna della baseline misurata.');const kind=$('[data-cmp-kind]').value,col=name=>$('[data-cmp-'+name+']').value.trim()===''?null:Number($('[data-cmp-'+name+']').value)-1;return{kind,header:$('[data-cmp-header]').checked,delimiter:$('[data-cmp-delimiter]').value==='tab'?'\t':$('[data-cmp-delimiter]').value,decimal:$('[data-cmp-decimal]').value,xColumn:col('x'),yColumn:col('y'),sigmaColumn:col('sigma'),phaseColumn:kind==='bode'?col('phase'):null,phaseSigmaColumn:kind==='bode'?col('phase-sigma'):null,baselineColumn:kind==='charge'&&$('[data-cmp-reference]').value==='absolute'?col('baseline'):null,xUnit:$('[data-cmp-xunit]').value,yUnit:$('[data-cmp-yunit]').value,side:$('[data-cmp-side]').value,...(target()?{target:target()}:{}),...(paired()?{subtractColumn:col('subtract'),subtractUnit:$('[data-cmp-subtract-unit]').value}:{}),independent:$('[data-cmp-independent]').checked};}
 function loadKind(event){const pending=event?.type==='change'&&(event.reuse||!dataset||rawValue()!==dataset.raw)?{
  raw:rawValue(),name:$('[data-cmp-name]').value,conditions:$('[data-cmp-conditions]').value,
  ...(event.reuse?{mapping:Object.fromEntries(['x','y','sigma','header','delimiter','decimal','xunit','yunit','side','independent'].map(field=>{
   const el=$('[data-cmp-'+field+']');return [field,el.type==='checkbox'?el.checked:el.value];
  }))}:{})
 }:null;clearResult();const kind=$('[data-cmp-kind]').value;
 if(precision)contextLabel.textContent='Raddrizzatore di precisione · '+(D.channels[target()]||'OUT · U1');
 $('[data-cmp-xunit]').innerHTML=D.xUnits(kind).map(u=>`<option>${u}</option>`).join('');$('[data-cmp-yunit]').innerHTML=D.yUnits(kind).map(u=>`<option>${u}</option>`).join('');$('.comparison-kind-note').textContent=D.currentKinds.includes(kind)?'Scegli la colonna della tensione sul dispositivo e quella della corrente. Il confronto e i residui sono espressi in ampere.':kind==='vtc'?'In VTC le colonne di tensione rappresentano ampiezze picco-picco, alla frequenza impostata.':kind==='charge'?'Inserisci la carica nominale iniettata e il picco di uscita rispetto alla baseline.':kind==='time'&&params?.type==='bridge-rectifier'?'Seleziona la colonna Vᴮ − Vᴬ (CH2 − CH1 con CH1 su A e CH2 su B).':'I confronti mantengono unità e riferimento del circuito corrente.';const study=current().comparisonStudy,records=study?.records||{},base=baseKey(),preferred=study?.active?.[base];
 recordId=event?.record===undefined?(records[preferred]?preferred:records[base]?base:D.collections(study,base)[0]?.[0]):event.record;
 dataset=records[recordId]||null;if(!dataset)recordId=null;
 if(dataset){setRaw(dataset.raw);$('[data-cmp-name]').value=dataset.name;$('[data-cmp-conditions]').value=dataset.conditions||'';const f=dataset.format;for(const[k,n]of [['delimiter','delimiter'],['decimal','decimal'],['xUnit','xunit'],['yUnit','yunit'],['side','side']])$('[data-cmp-'+n+']').value=f[k]==='\t'?'tab':f[k];for(const[k,n]of [['xColumn','x'],['yColumn','y'],['sigmaColumn','sigma'],['phaseColumn','phase'],['phaseSigmaColumn','phase-sigma']])$('[data-cmp-'+n+']').value=f[k]==null?'':f[k]+1;$('[data-cmp-header]').checked=f.header;$('[data-cmp-independent]').checked=f.independent;status('Dati salvati riaperti: ricalcola il confronto sul modello attuale.');}else{setRaw('');$('[data-cmp-name]').value='I miei dati';$('[data-cmp-conditions]').value='';$('[data-cmp-x]').value='1';$('[data-cmp-y]').value='2';$('[data-cmp-sigma]').value='';$('[data-cmp-phase]').value='';$('[data-cmp-phase-sigma]').value='';$('[data-cmp-header]').checked=true;status('Inserisci i tuoi dati; l’originale rimarrà conservato nel progetto.');}if(pending?.raw&&!dataset){setRaw(pending.raw);$('[data-cmp-name]').value=pending.name;$('[data-cmp-conditions]').value=pending.conditions;
 if(pending.mapping)for(const [field,value] of Object.entries(pending.mapping)){
  const el=$('[data-cmp-'+field+']');if(el.type==='checkbox')el.checked=value;else el.value=value;
 }
 status('Dati in preparazione conservati: conferma colonne e unità per il nuovo confronto.');}if(dataset?.format?.baselineColumn!==undefined&&dataset.format.baselineColumn!==null){$('[data-cmp-reference]').value='absolute';$('[data-cmp-baseline]').value=String(dataset.format.baselineColumn+1);}else{$('[data-cmp-reference]').value='relative';$('[data-cmp-baseline]').value='';}
 if(bridge){
   const f=dataset?.format;
   $('[data-cmp-bridge]').value=f?.subtractColumn!==undefined?'pair':(dataset?'difference':$('[data-cmp-bridge]').value);
   $('[data-cmp-subtract]').value=f?.subtractColumn!==undefined?f.subtractColumn+1:2;
   $('[data-cmp-subtract-unit]').value=f?.subtractUnit||'V';
   bridgeControls();
 }
 baselineControls();for(const el of dialog.querySelectorAll('[data-phase-field]'))el.hidden=kind!=='bode';$('[data-cmp-original]').disabled=!dataset||!sameContext();shelfOptions();
 if(fitControls.dataset.kind!==kind){fitControls.dataset.kind=kind;$('[data-cmp-fit-max]').value='';$('[data-cmp-fit]').checked=false;}if(presentationDefaults)restorePresentation(dataset?.presentation);}
 async function calculate(){if(!dataset)throw Error('Controlla e salva prima i dati.');clearResult();const runRevision=revision,doc=current(),modelStamp=C.stamp(doc);status('Calcolo del modello in corso…');const calculated=await tasks.run('compareObservations',{doc,dataset});if(runRevision!==revision)return;if(modelStamp!==C.stamp(current())){clearResult();status('Il circuito è cambiato durante il calcolo: dati conservati, confronto da ricalcolare.');return;}result=calculated;resultDoc=doc;savePresentation();const s=result.stats;status(`${s.compared} punti confrontati · ${s.outOfDomain??s.outside} fuori intervallo.`,s.compared===0);$('[data-cmp-summary]').innerHTML=`<p>${result.domain?'Intervallo del modello · '+esc(result.domain.map(x=>L.format(x,result.xUnit,4)).join(' – ')):''}</p><p><strong>RMS residui:</strong> ${esc(L.format(s.rms,result.unit,5))} · <strong>Scarto massimo:</strong> ${esc(L.format(s.maxAbsolute,result.unit,5))}${s.chi2!==null?' · χ² = '+esc(L.format(s.chi2))+' (nessun parametro stimato)':''}</p><p>${result.previousModelChanged?'Il modello è cambiato rispetto all’importazione; confronto ricalcolato, dati originali conservati. ':''}${result.channel?'':esc(result.warnings.join(' '))}</p>`+(result.channel?'<details><summary>Ipotesi del confronto</summary><p>'+esc(result.warnings.join(' '))+'</p></details>':'');
 drawPlots();
 $('.comparison-table').innerHTML='<table><thead><tr><th>X</th><th>Misura</th><th>Modello</th><th>u standard</th><th>Scarto</th><th>Scarto / u</th><th>Fase Δ°</th><th>Stato</th></tr></thead><tbody>'+result.rows.slice(0,200).map(p=>'<tr>'+[L.format(p.x,result.xUnit,5),L.format(p.observed??p.y,result.unit,5),L.format(p.theory,result.unit,5),L.format(p.sigma,result.unit,5),L.format(p.residual,result.unit,5),L.format(p.z,'',4),L.format(p.phaseResidual,'°',4),p.status].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+(result.rows.length>200?'<p>Prime 200 righe. Tutte le misure sono disponibili in Tabella e nel CSV.</p>':'');for(const s of ['csv','report','png','svg','source','a4'])$('[data-cmp-'+s+']').disabled=false;}
 function comparisonData(){
  return result??window.ComparisonGraphs.observations(dataset.format,measurements());
 }
 function tableSpec(){
  if(!dataset||!sameContext()||(result&&C.stamp(current())!==result.modelStamp))return null;
  const {rows,kind}=comparisonData(),format=dataset.format;
  const yUnit=kind==='vtc'?(['Vpp','mVpp'].includes(format.yUnit)?format.yUnit:'Vpp'):format.yUnit;
  const fitAt=row=>fit&&row.x>=fit.from&&row.x<=fit.to&&(kind!=='diodeIV'||row.observed>0)?fit.predict(row.x):null;
  return {title:dataset.name,xUnit:format.xUnit,yUnit,xScale:D.X[format.xUnit],yScale:D.Y[yUnit],
   rows:fit?rows.map(row=>({...row,estimated:fitAt(row)})):rows,
   hasStatus:true,hasPhase:rows.some(row=>Number.isFinite(row.phase)||Number.isFinite(row.phaseTheory)),hasFit:Boolean(fit),hasModel:rows.some(row=>Number.isFinite(row.theory)),hasResidual:rows.some(row=>Number.isFinite(row.z))};
 }
 function drawPlots(){
  if(!dataset||!sameContext())return;
  const data=comparisonData(),kind=data.kind,diode=kind==='diodeIV',charge=kind==='charge',model=Boolean(result);
  const transient=kind==='time',fitUnit=transient?dataset.format.xUnit:charge?'pC':diode?'V':'Vpp';
  const fitToggle=$('[data-cmp-fit]'),limitInput=$('[data-cmp-fit-max]'),startInput=$('[data-cmp-fit-min]'),fitNote=$('[data-cmp-fit-note]');
  limitInput.disabled=startInput.disabled=!fitToggle.checked;fitNote.textContent='';fit=null;
  if(diode&&fitToggle.checked){
   setupDiodeFitWindow();
   if(fitWindowDataset!==dataset){
    fitWindowDataset=dataset;
    positiveDiodePoints=data.rows.filter(row=>row.observed>0).map(row=>({x:row.x,y:Math.log(row.observed)}));
   }
   fitWindow.update(positiveDiodePoints);
  }else if(fitWindow)fitWindow.update([]);
  if(!fitControls.hidden&&fitToggle.checked){
   try{
    const boundary=(input,fallback)=>input.value.trim()?Number(input.value.trim().replace(',','.'))*D.X[fitUnit]:fallback;
    const from=boundary(startInput,-Infinity),to=boundary(limitInput,Infinity);
    if(!(to>from))throw Error('Indica un intervallo valido in '+fitUnit+'.');
    if(transient){
     const rows=data.rows.map(row=>({x:row.x,y:row.observed,sigma:row.sigma}));
     fit=fitTransient(rows,{kind:$('[data-cmp-fit-kind]').value,from,to,independent:dataset.format.independent});
    }else{
     const inputs=(diode?data.rows.filter(row=>row.observed>0):data.rows).filter(row=>row.x>=from).map(row=>({x:row.x,
      y:diode?Math.log(row.observed):row.observed,sigma:diode?row.sigma/row.observed:row.sigma}));
     fit=window.LabMeasurements.linearFit(inputs,to);fit.df=fit.count-2;
     if(dataset.format.independent&&fit.weighted)fit.chi2=inputs.filter(row=>row.x<=fit.to)
      .reduce((sum,row)=>sum+((row.y-fit.predict(row.x))/row.sigma)**2,0);
     if(diode){const logPredict=fit.predict;fit.predict=x=>Math.exp(logPredict(x));}
    }
    if(!fit)fitNote.textContent='Fit in corso sui campioni selezionati…';
    else{
    const summary=transient?'τ = '+L.format(fit.tau,'s',5)+(fit.uTau===null?'':' ± '+L.format(fit.uTau,'s',3))+
     (fit.frequency===undefined?'':' · f = '+L.format(fit.frequency,'Hz',5)+(fit.uFrequency===null?'':' ± '+L.format(fit.uFrequency,'Hz',3))):
     diode?'pendenza '+L.format(fit.slope,'V⁻¹',5)+' · intercetta ln(I/A) '+L.format(fit.intercept,'',5):
     'pendenza '+L.format(fit.slope,charge?'V/C':'V/V',5)+' · intercetta '+L.format(fit.intercept,'V',5);
    fitNote.textContent=(fit.weighted?'Fit pesato':'Fit non pesato')+' · '+fit.count+' punti · '+summary+'. '+
     'Intervallo '+[fit.from,fit.to].map(value=>L.format(value,data.xUnit,4)).join(' – ')+'. '+(fit.warnings||[]).join(' ');
    }
   }catch(error){fitNote.textContent=error.message;}
  }
  const drawable=!diode||data.rows.some(row=>row.observed>0)||model;
  for(const name of ['png','svg','source','a4'])$('[data-cmp-'+name+']').disabled=!drawable;
  if(!drawable){plot.clear();residual.clear();residualNote.textContent='La scala logaritmica richiede correnti positive.';return;}
  const {axes,main,residuals,references}=window.ComparisonGraphs.overlay(data,fit,model);
  plot.set(main);
  function updatePreviewCount(){
   const shown=plot.displayedPoints,total=data.rows.length;
   previewCount.textContent=shown<total?' · '+shown+' punti visibili su '+total+'. Esportazione e fit usano tutti i campioni selezionati.':'';
  }
  plot.onStateChange=updatePreviewCount;
  if(kind==='bode')drawPhase(data,axes);
  if(!references.length){residual.clear();bodeVisibility();updatePreviewCount();residualNote.textContent='';return;}
  const config=window.LabPlot.residualConfig(residuals,references,{...axes,requireNormalized:true,xRange:plot.domain.map(plot.fromDomain)});
  const hasResiduals=config.data.some(row=>references.some(ref=>Number.isFinite(row[ref.key])));
  if(hasResiduals)residual.set(config);else residual.clear();
  bodeVisibility();updatePreviewCount();
  const note=hasResiduals?config.note.replace(/^Residui divisi per l’incertezza standard della misura\.\s*/,''):config.note;
  residualNote.replaceChildren(document.createTextNode(note));
  if(!hasResiduals&&!data.rows.some(row=>row.sigma>0)){
   const edit=document.createElement('button');edit.type='button';edit.textContent='Imposta colonna u';
   edit.addEventListener('click',()=>wizard?.show(1));residualNote.append(edit);
  }
 }
 function graphExport(){
  if(!dataset||!sameContext()||!plot.data.length||(result&&C.stamp(current())!==result.modelStamp))return null;
  const doc=resultDoc||current(),circuit=doc.mode==='free'?doc.name:L.CATALOG.find(entry=>entry.id===doc.experiment)?.name;
  const kind=dataset.format.kind,diode=kind==='diodeIV',p=exporter.parameter;
  const statistic=fit?.chi2??null,stats=result?.stats;
  const name=$('[data-cmp-graph-title]')?.value.trim();
  const xLabel=$('[data-cmp-graph-x]')?.value.trim(),yLabel=$('[data-cmp-graph-y]')?.value.trim();
  const view=$('[data-cmp-bode-view]').value,plots=[];
  if(kind!=='bode'||view!=='phase'){
   plots.push({svg:plot.svg,plot,series:plot.config.series,xLabel,yLabel});
   if(residual.series.length)plots.push({svg:residual.svg,plot:residual,series:residual.config.series,xLabel,residual:true});
  }
  if(kind==='bode'&&view!=='magnitude'&&phasePlot.data.length){
   plots.push({svg:phasePlot.svg,plot:phasePlot,series:phasePlot.config.series,xLabel});
   if(phaseResidual.series.length)plots.push({svg:phaseResidual.svg,plot:phaseResidual,series:phaseResidual.config.series,xLabel,residual:true});
  }
  if(!plots.length)return null;
  const fitRange=fit&&{id:'fit-range',label:'Intervallo del fit',
   text:'Intervallo del fit = '+[fit.from,fit.to].map(value=>L.format(value,plot.config.xUnit,5)).join(' – ')};
  return {title:name||dataset.name+' · '+circuit,name:'confronto-misure-modello',plots,parameters:[
   ...(fit?[
    ...(fit.kind?[p('tau','τ del fit',fit.tau,'s',fit.uTau),p('frequency','Frequenza del fit',fit.frequency,'Hz',fit.uFrequency),
     p('offset','Tensione finale del fit',fit.finalValue??fit.offset,'V',fit.uFinal??fit.uOffset)]:[
     p('slope','Pendenza del fit',fit.slope,diode?'V⁻¹':kind==='charge'?'V/C':'V/V'),
     p('intercept',diode?'Intercetta ln(I/A) del fit':'Intercetta del fit',fit.intercept,diode?'':kind==='vtc'?'Vpp':'V')]),
    fitRange,p('fit-count','Punti inclusi nel fit',fit.count),
    p('chi2',diode?'χ² del fit semilogaritmico':'χ² del fit',statistic),
    p('reduced-chi2','χ²/ν del fit',statistic===null?null:statistic/fit.df),p('df','ν del fit',fit.df)]:[]),
   p('model-count','Punti confrontati col modello',stats?.compared),
   p('model-rms','RMS degli scarti dal modello',stats?.rms,result?.unit),
   p('model-chi2','χ² del confronto col modello',stats?.chi2)]};
 }
 $('[data-cmp-bode-view]').addEventListener('change',()=>{bodeVisibility();wizard?.refreshGraph();});
 for(const field of [$('[data-cmp-fit]'),$('[data-cmp-fit-kind]'),$('[data-cmp-fit-min]'),$('[data-cmp-fit-max]')])field.addEventListener('change',()=>{if(dataset)drawPlots();});
 dialog.addEventListener('click',async e=>{const target=e.target;try{if(target.closest('[data-cmp-fullscreen]'))return;if(target.closest('[data-cmp-close]')){savePresentation();dialog.close();return;}requireContext();if(target.closest('[data-cmp-import]')){const doc=current(),candidate={...D.parse(rawValue(),options()),name:$('[data-cmp-name]').value.trim()||'I miei dati',conditions:$('[data-cmp-conditions]').value,modelStamp:C.stamp(doc)},study=M.clone(doc.comparisonStudy||{version:1,records:{}});const recordKey=key(doc,candidate.format.kind,candidate.format.target);
 if(D.storesRawOnly(recordKey,candidate.format,candidate.raw))delete candidate.points;
 if(study.records[recordKey])study.records[newId(recordKey)]=study.records[recordKey];
 candidate.modelSnapshot=modelSnapshot(doc);candidate.presentation=readPresentation();delete candidate.presentation.modelCompared;
 study.records[recordKey]=candidate;study.active={...study.active,[recordKey]:recordKey};D.validateStudy(study);commit(doc,study);recordId=recordKey;if(precision){const option=$('[data-cmp-node]').selectedOptions[0];if(option&&!option.textContent.endsWith('dati salvati'))option.textContent+=' · dati salvati';}dataset=candidate;shelfOptions();clearResult();$('[data-cmp-original]').disabled=false;status('Dati salvati per questa analisi. Non occorre importarli di nuovo: premi Confronta. Un nuovo salvataggio sostituisce la tabella di questa analisi.');drawPlots();}if(target.closest('[data-cmp-run]'))await calculate();if(target.closest('[data-cmp-source]'))exporter.showSource(graphExport(),exportChoices);if(target.closest('[data-cmp-a4]')){
   const graph=graphExport(),table=wizard?.tableSnapshot();
   if(!graph||!table)throw Error('Prepara i dati prima di aprire la relazione.');
   const graphic=exporter.build(graph.plots,graph.title,{...exporter.settings(exportChoices,graph),includeResiduals:true,layout:'standard'});
   const notes=[$('[data-cmp-fit-note]').textContent,...(result?.warnings||[])].filter(Boolean);
   window.ComparisonPrint.open({title:graph.title,conditions:dataset.conditions,facts:$('[data-cmp-summary]').textContent,
    graph:graphic,table,notes,model:dataset.modelSnapshot});
  }if(target.closest('[data-cmp-png],[data-cmp-svg]')){
  const spec=graphExport();
  if(!spec)throw Error('Calcola il confronto o il fit prima di esportare.');
  await exporter.save(spec.plots,spec.title,spec.name,target.closest('[data-cmp-svg]')?'svg':'png',exporter.settings(exportChoices,spec));
 }if(target.closest('[data-cmp-original]')&&dataset)window.circuitEditor.download(dataset.raw,'text/csv',dataset.name+'-originale.csv');if(target.closest('[data-cmp-csv]')||target.closest('[data-cmp-report]')){if(!result||C.stamp(current())!==result.modelStamp)throw Error('Il modello è cambiato: ricalcola il confronto.');if(target.closest('[data-cmp-csv]'))window.circuitEditor.download(E.csv(result),'text/csv','confronto-misure-modello.csv');else{const model=resultDoc.mode==='free'?resultDoc:L.circuit(resultDoc),info=window.ModelInfo.describe(model);window.circuitEditor.download(E.report(result,dataset,resultDoc,info),'text/html','confronto-misure-modello.html');}}}catch(error){if(error.name==='AbortError')return;status(error.message,true);if(target.closest('[data-cmp-run]')&&dataset&&sameContext())drawPlots();}});
 function selectCollection(record){
  try{
   requireContext();savePresentation();
   if(record){
    const doc=current(),study=M.clone(doc.comparisonStudy),base=baseKey();
    if(study.active?.[base]!==record){
     study.active={...study.active,[base]:record};D.validateStudy(study);commit(doc,study);
    }
   }
   loadKind({record});detectInstrument();
  }catch(error){status(error.message,true);return;}
  wizard?.show(dataset?2:0);if(dataset){drawPlots();$('[data-cmp-run]').click();}
 }
 dialog.selectSavedRecord=id=>{
  if(!dataset&&rawValue().trim()){
   shelfOptions();status('La bozza è ancora aperta. Salvala prima di aprire la serie raccolta.');return;
  }
  const saved=current().comparisonStudy?.records[id];
  if(!saved)return;
  savePresentation();
  $('[data-cmp-kind]').value=saved.format.kind;
  if(precision)$('[data-cmp-node]').value=saved.format.target||'';
  selectCollection(id);
 };
 $('[data-cmp-collection]').addEventListener('change',()=>selectCollection($('[data-cmp-collection]').value));
 $('[data-cmp-capture]').addEventListener('change',event=>{
  if(event.target.value)dialog.selectSavedRecord(event.target.value);
 });
 $('[data-cmp-new]').addEventListener('click',()=>{
  if(dataset)selectCollection('');
  else wizard?.show(0);
  $('[data-cmp-raw]').focus();
 });
 $('[data-cmp-duplicate]').addEventListener('click',()=>{
  try{
   requireContext();if(!dataset)return;savePresentation();
   const doc=current(),study=M.clone(doc.comparisonStudy),id=newId(baseKey());
   study.records[id]={...dataset,name:(dataset.name.slice(0,111)+' · copia'),modelSnapshot:dataset.modelSnapshot||modelSnapshot(doc)};
   D.validateStudy(study);commit(doc,study);selectCollection(id);
   $('.comparison-record-actions summary').focus();
  }catch(error){status(error.message,true);}
 });
 dialog.addEventListener('plot-export-change',schedulePresentation);
 dialog.addEventListener('input',event=>{if(event.target.matches(presentationSelector)){fitWindow?.draw();schedulePresentation();}});
 dialog.addEventListener('change',event=>{if(event.target.matches(presentationSelector)){fitWindow?.draw();schedulePresentation();}});
 $('[data-cmp-reference]').addEventListener('change',()=>{baselineControls();clearResult();dataset=null;status('Riferimento modificato: verifica e salva le colonne prima del confronto.');});
 $('[data-cmp-kind]').addEventListener('change',event=>{fileTicket++;loadKind(event);try{detectInstrument();}catch(e){status(e.message,true);}});
 $('[data-cmp-file]').addEventListener('change',async()=>{const ticket=++fileTicket;try{const file=$('[data-cmp-file]').files[0];if(file){if(file.size>D.limits.maxBytes)throw Error('CSV ammesso fino a 750 kB.');const raw=await file.text();if(ticket!==fileTicket||!dialog.isConnected)return;setRaw(raw);$('[data-cmp-name]').value=file.name.slice(0,120);dataset=null;$('[data-cmp-original]').disabled=true;clearResult();detectInstrument();status(wasInstrument?'Traccia Tektronix riconosciuta: controlla l’anteprima, poi salva.':'File letto: scegli colonne e unità, poi controlla e salva.');}}catch(e){if(ticket===fileTicket)status(e.message,true);}finally{if(ticket===fileTicket)$('[data-cmp-file]').value='';}});
 $('[data-cmp-node]')?.addEventListener('change',()=>{loadKind({type:'change',reuse:true});try{detectInstrument();}catch(e){status(e.message,true);}});
 $('[data-cmp-bridge]')?.addEventListener('change',()=>{
  clearResult();dataset=null;
  if(paired()&&$('[data-cmp-y]').value===$('[data-cmp-subtract]').value)$('[data-cmp-y]').value='3';
  bridgeControls();
  try{detectInstrument();status('Verifica le colonne e salva il confronto.');}catch(e){status(e.message,true);}
 });
 for(const input of dialog.querySelectorAll('input,textarea,select'))if(!input.closest('[data-plot-export-options],.comparison-fit-controls,.comparison-shelf,.comparison-bode-view')&&!input.matches('[data-cmp-kind],[data-cmp-file],[data-cmp-node],[data-cmp-bridge]'))input.addEventListener('input',()=>{fileTicket++;clearResult();dataset=null;status('Impostazioni modificate: controlla e salva prima del confronto.');$('[data-cmp-original]').disabled=true;if(input.matches('[data-cmp-raw]'))try{detectInstrument();}catch(e){status(e.message,true);}});
 let contextActive=true;
 function changed(){
  const active=sameContext();
  if(!active){
   fileTicket++;clearResult();status('Pannello di un’altra esperienza: torna al circuito indicato o chiudi e riaprilo. Bozza conservata.',true);
  }else{
   const saved=dataset&&window.LabCaptureModel?.isCapture(recordId)&&current().comparisonStudy?.records[recordId];
   if(saved&&(saved.raw!==dataset.raw||JSON.stringify(saved.format)!==JSON.stringify(dataset.format))){
    loadKind({record:recordId});drawPlots();status('Misure aggiornate dalla raccolta.');
   }else if(result&&C.stamp(current())!==result.modelStamp){
    clearResult();status('Il circuito è cambiato: dati conservati, confronto da ricalcolare.');drawPlots();
   }else if(!contextActive)status('Circuito del pannello attivo.');
  }
  contextActive=active;
  wizard?.refreshGraph();wizard?.refreshTable();
 }
 for(const event of ['guided-lab-state','circuit-lab-document','circuit-lab-mode'])document.addEventListener(event,changed);dialog.addEventListener('close',()=>{leaveFullscreen();panels.delete(origin);document.removeEventListener('fullscreenchange',fullscreenChanged);try{savePresentation();}catch(error){window.circuitEditor.note(error.message,true);}fileTicket++;revision++;tasks.cancel();transientJob=null;fitTasks.cancel();clearReview();plot.destroy();residual.destroy();phasePlot.destroy();phaseResidual.destroy();for(const event of ['guided-lab-state','circuit-lab-document','circuit-lab-mode'])document.removeEventListener(event,changed);dialog.remove();});
 if(precision){
   const select=$('[data-cmp-node]'),byProbe={'R2:a':'v2','U2:out':'aux'};
   const records=initial.comparisonStudy?.records||{};
   for(const option of select.options)if(records[key(initial,'time',option.value)])option.textContent+=' · dati salvati';
   select.value=byProbe[params.bench?.channels?.[1]?.target]||(records[key(initial,'time','')]?'':Object.keys(D.channels).find(channel=>records[key(initial,'time',channel)])||'');
 }
 const selected=initial.comparisonStudy?.records[record];
 const analysis=selected?.format.kind||(initial.mode==='free'?initial.settings.analysis:initial.analysis);
 $('[data-cmp-kind]').value=D.xUnits(analysis).length?analysis:'time';
 if(selected&&precision)$('[data-cmp-node]').value=selected.format.target||'';
 loadKind(selected?{record}:undefined);detectInstrument();if(dataset){status('Dati salvati per questa analisi.');drawPlots();}wizard=window.ComparisonWizard?.install(dialog,{saved:Boolean(dataset),tableSpec,hasPlot:()=>plot.data.length>0,previewGraph:()=>{
  const spec=graphExport();
  if(!spec)throw Error('Grafico da aggiornare. Torna al confronto e ricalcola.');
  const content=exportChoices.querySelector('[data-plot-content]');
  const available=spec.plots.some(item=>item.residual);
  const residualChoice=[...content.options].find(option=>option.value==='all');residualChoice.disabled=!available;
  $('[data-cmp-export-residual-hint]').textContent=available?'':'Residui disponibili dopo il confronto con un riferimento e con una colonna u valida.';
  return exporter.build(spec.plots,spec.title,{...exporter.settings(exportChoices,spec),preview:true});
 },validate:()=>D.parse(rawValue(),options()),dirty:()=>{clearResult();dataset=null;$('[data-cmp-original]').disabled=true;status('Colonne o unità modificate: salva i dati prima del confronto.');}});(window.StudentDock?.open(dialog)||dialog.showModal());
 presentationDefaults=readPresentation();restorePresentation(dataset?.presentation);
 if(review)dialog.showCaptureReview();else refreshReview();
 if(dataset)$("[data-cmp-run]").click();
}
 document.addEventListener('click',e=>{if(e.target.closest('[data-open-comparison]'))open();});window.MeasurementComparison={open};
})();
