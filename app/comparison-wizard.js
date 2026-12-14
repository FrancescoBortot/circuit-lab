/* Preview and validate the actual import settings without saving observations. */
(() => {
 'use strict';
 function install(dialog,{saved=false,dirty=()=>{},validate=()=>{},hasPlot=()=>false,previewGraph=()=>null,tableSpec=()=>null}={}){
  const $=s=>dialog.querySelector(s),fields=[...dialog.querySelectorAll('.comparison-fields')],steps=[0,1,2,3,4].map(()=>document.createElement('section'));
  const nav=document.createElement('nav'),workflow=document.createElement('div'),outputs=document.createElement('div');
  const preview=document.createElement('div'),status=$('[data-cmp-status]');
  let active=saved?2:0,suggestedRaw=saved?$('[data-cmp-raw]').value:null;
  nav.className='student-import-steps';nav.setAttribute('aria-label','Passaggi del confronto dati');
  workflow.className='comparison-workflow';outputs.className='comparison-outputs';
  workflow.setAttribute('role','group');workflow.setAttribute('aria-label','Preparazione del confronto');
  outputs.setAttribute('role','group');outputs.setAttribute('aria-label','Presentazione dei risultati');
  nav.append(workflow,outputs);
  const stages=[
   ['Importa','Scegli le misure','Apri un CSV oppure incolla la tabella completa di intestazioni.'],
   ['Verifica colonne','Controlla colonne e unità','Associa la colonna di incertezza standard per ottenere gli scarti normalizzati.'],
   ['Confronto','Confronta col modello',''],
   ['Grafico','Prepara il grafico',''],
   ['Tabella','Prepara la tabella','Imposta precisione, stile e intestazioni, poi scarica l’immagine.']
  ];
  steps.forEach((section,i)=>{
   section.className='student-import-step';section.dataset.importStep=String(i);
   const h=document.createElement('h3'),p=document.createElement('p');
   h.textContent=stages[i][1];h.tabIndex=-1;p.textContent=stages[i][2];section.append(h);
   if(p.textContent)section.append(p);
  });
  const table=window.ComparisonTable.install(steps[4],tableSpec);
  const instrumentNote=$('[data-cmp-instrument]');
  steps[0].append(fields[0],$('[data-cmp-raw]'));if(instrumentNote)steps[0].append(instrumentNote);
  const help=$('.comparison-help');if(help)steps[0].append(help);
  const primary=fields[1],advanced=document.createElement('details');
  advanced.innerHTML='<summary>Formato CSV e impostazioni avanzate</summary><div class="comparison-fields"></div>';
  for(const name of ['header','delimiter','decimal','phase','phase-sigma','side'])advanced.lastElementChild.append($('[data-cmp-'+name+']').closest('label'));
  steps[1].append(primary,preview,advanced);
  const baselineFields=$('[data-cmp-baseline-fields]');if(baselineFields)steps[1].append(baselineFields);
  const independent=$('[data-cmp-independent]')?.closest('label');if(independent)steps[1].append(independent);
  const output=$('.flow-actions'),files=document.createElement('div'),graph=document.createElement('div'),settings=document.createElement('div');
  output.classList.add('comparison-primary-actions');files.className='flow-actions comparison-file-actions';
  for(const name of ['csv','report','original'])files.append($('[data-cmp-'+name+']'));
  const fileDetails=document.createElement('details');fileDetails.className='comparison-extra';
  fileDetails.innerHTML='<summary>Dati, CSV e relazione</summary>';fileDetails.append(files);
  graph.className='comparison-export-actions';
  settings.className='comparison-graph-settings';
  const options=dialog.querySelector('[data-plot-export-options]');if(options)graph.append(options);
  const download=window.StudentUI.actionDisclosure('Scarica','Scarica grafico di confronto',[$('[data-cmp-png]'),$('[data-cmp-svg]'),$('[data-cmp-source]'),$('[data-cmp-a4]')]);
  const labels=document.createElement('div');labels.className='comparison-fields';
  labels.innerHTML='<label>Titolo facoltativo<input maxlength="120" data-cmp-graph-title placeholder="Nome dei dati e del circuito"></label>'+
   '<label>Etichetta X facoltativa<input maxlength="60" data-cmp-graph-x placeholder="Grandezza ricavata dall’analisi"></label>'+
   '<label>Etichetta Y facoltativa<input maxlength="60" data-cmp-graph-y placeholder="Grandezza ricavata dall’analisi"></label>';
  const figure=document.createElement('div');figure.className='comparison-export-preview';figure.setAttribute('aria-label','Anteprima del grafico esportato');
  const residualHint=document.createElement('p');residualHint.setAttribute('data-cmp-export-residual-hint','');
  const textControls=document.createElement('details');textControls.className='comparison-graph-labels';
  textControls.innerHTML='<summary>Titolo e assi</summary>';textControls.append(labels);
  settings.append(graph,textControls,residualHint);
  const previewArea=document.createElement('div');previewArea.className='comparison-graph-preview-area';
  previewArea.append(download,figure);
  steps[3].append(previewArea,settings);
  let frame=0;
  const refreshGraph=()=>{
   cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
    if(active!==3||!dialog.isConnected)return;
    try{const svg=previewGraph();if(svg)figure.replaceChildren(svg);}
    catch(error){figure.textContent=error.message;}
   });
  };
  steps[3].addEventListener('plot-export-change',refreshGraph);
  for(const field of labels.querySelectorAll('input'))field.addEventListener('input',refreshGraph);
  if(options)options.open=true;
  const results=document.createElement('div');results.className='comparison-results';
  for(const selector of ['.comparison-kind-note','.comparison-fit-controls','[data-cmp-mapping]','.comparison-bode-view','[data-cmp-summary]']){
   const el=$(selector);if(el)steps[2].append(el);
  }
  steps[2].append(output,results);
  for(const el of [...dialog.querySelectorAll('.comparison-plot')]){
   const scope=el.previousElementSibling;
   const cursor=scope?.classList.contains('plot-scope-controls')?scope.previousElementSibling:scope;
   if(cursor?.classList.contains('cursor-toolbar'))results.append(cursor);
   if(scope?.classList.contains('plot-scope-controls'))results.append(scope);
   results.append(el);
  }
  const residualNote=$('[data-cmp-residual-note]');if(residualNote)results.append(residualNote);
  const details=document.createElement('details');details.className='comparison-extra';
  details.innerHTML='<summary>Tabella del confronto</summary>';details.append($('.comparison-table'));results.append(details,fileDetails);
  const controls=document.createElement('footer'),back=document.createElement('button'),next=document.createElement('button');
  controls.className='comparison-navigation';back.textContent='← Indietro';next.textContent='Continua →';controls.append(back,next);
  const container=document.createElement('div');container.className='comparison-stage-body';
  const context=['.comparison-context','.comparison-shelf','.comparison-capture-review'].map($).filter(Boolean);
  container.append(...context,...steps);
  $('.dialog-heading').after(nav);dialog.append(container,status,controls);status.setAttribute('role','status');
  function renderPreview(){
   const raw=$('[data-cmp-raw]').value;if(new TextEncoder().encode(raw).length>window.ComparisonData.limits.maxBytes)throw Error('Dati ammessi fino a 750 kB.');
   const delimiter=$('[data-cmp-delimiter]').value,table=window.ComparisonData.csvRows(raw,delimiter==='tab'?'\t':delimiter),header=$('[data-cmp-header]').checked;
   if(table.rows.length<(header?3:2))throw Error('Inserisci almeno due righe di dati oltre all’eventuale intestazione.');
   const instrument=window.ComparisonData.instrumentRows(window.ComparisonData.csvRows(raw));
   const paired=$('[data-cmp-bridge]')?.value==='pair';
   const hints=header?window.StudentTools.columnHints(table.rows[0],$('[data-cmp-kind]').value,{target:$('[data-cmp-node]')?.value,paired}):null;
   if(suggestedRaw!==raw&&!instrument&&hints){
    suggestedRaw=raw;
    const sigma=$('[data-cmp-sigma]');
    if(!paired&&sigma.value===''&&hints.sigmaColumn!==null&&hints.sigmaColumn!==hints.xColumn&&hints.sigmaColumn!==hints.yColumn){
     sigma.value=hints.sigmaColumn+1;
    }
    for(const key of ['x','y']){
     const unit=hints[key+'Unit'],field=$('[data-cmp-'+key+'unit]');
     if(Number($('[data-cmp-'+key+']').value)===hints[key+'Column']+1&&unit&&[...field.options].some(o=>o.value===unit))field.value=unit;
    }
   }
   preview.replaceChildren();const p=document.createElement('p'),wrap=document.createElement('div'),tableNode=document.createElement('table');
   p.className='comparison-preview-note';p.textContent=instrument?window.RCAnalysis.instrumentSummary(instrument)+' Anteprima dei primi 8 campioni (s, V), inclusa la prima riga del file.':'Anteprima delle prime 8 righe. Separatore rilevato: '+(table.delimiter==='\t'?'tab':table.delimiter)+'. Controlla colonne e unità.';
   wrap.className='student-table';for(const [index,row] of (instrument?[['Tempo (s)','Tensione (V)'],...instrument.points.slice(0,8).map(p=>[p.x,p.y])]:table.rows.slice(0,8)).entries()){
    const tr=document.createElement('tr');for(const value of row){const td=document.createElement(index===0&&(header||instrument)?'th':'td');td.textContent=value;tr.append(td);}tableNode.append(tr);
   }
   wrap.append(tableNode);const use=document.createElement('button');use.textContent='Usa colonne e unità suggerite';use.disabled=!header||Boolean(instrument);
   if(!header)use.title='Senza intestazioni scegli manualmente colonne e unità.';
   use.addEventListener('click',()=>{
    if(!hints||instrument)return;
    for(const[key,name]of [['xColumn','x'],['yColumn','y'],['sigmaColumn','sigma'],['phaseColumn','phase'],['phaseSigmaColumn','phase-sigma']])$('[data-cmp-'+name+']').value=hints[key]==null?'':hints[key]+1;
    for(const[key,name]of [['xUnit','xunit'],['yUnit','yunit']])if(hints[key]&&[...$('[data-cmp-'+name+']').options].some(o=>o.value===hints[key]))$('[data-cmp-'+name+']').value=hints[key];
    if(paired){
     $('[data-cmp-subtract]').value=hints.subtractColumn+1;
     if(hints.subtractUnit)$('[data-cmp-subtract-unit]').value=hints.subtractUnit;
    }
    if(table.delimiter!==','&&table.rows.slice(header?1:0).some(row=>row.some(v=>/^[-+]?\d+,\d+(?:e[-+]?\d+)?$/i.test(v))))$('[data-cmp-decimal]').value=',';
    dirty();refreshMapping();status.textContent='Suggerimenti applicati ai campi: controllali. I dati non sono ancora salvati.';
   });
   const feedback=document.createElement('p');feedback.dataset.cmpColumnFeedback='';feedback.setAttribute('role','status');
   preview.append(p,wrap,use,feedback);refreshMapping();
  }
  function refreshMapping(){
   const summary=$('[data-cmp-column-feedback]');if(!summary)return;
   try{
    const {points,format}=validate(),n=points.filter(row=>row.sigma>0).length;
    const quantities={time:['Tempo','Tensione'],bode:['Frequenza','Risposta'],charge:['Carica','Tensione'],
     vtc:['Ampiezza ingresso','Ampiezza uscita'],diodeIV:['Tensione diodo','Corrente'],mosOutput:['Tensione drain-source','Corrente'],mosTransfer:['Tensione gate-source','Corrente']};
    const [x,y]=quantities[format.kind]??['Ascissa','Misura'];
    const yColumn=format.subtractColumn===undefined?format.yColumn+1:`col. ${format.yColumn+1} − col. ${format.subtractColumn+1}`;
    const values=[`X · ${x} (${format.xUnit}), col. ${format.xColumn+1}`,`Y · ${y} (${format.yUnit}), ${typeof yColumn==='number'?'col. ':''}${yColumn}`,
     format.sigmaColumn===null?'u · non associata':`u · col. ${format.sigmaColumn+1}, ${n}/${points.length} valori positivi`];
    summary.replaceChildren(...values.map(value=>{const span=document.createElement('span');span.textContent=value;return span;}));
    summary.dataset.ready='true';
   }catch(error){summary.textContent=error.message;summary.dataset.ready='false';}
  }
  function show(index,focus=true){
   try{
    if(index===1)renderPreview();
    if(index===2)validate();
    if(index===3&&!hasPlot())throw Error('Salva le misure prima di preparare il grafico.');
    active=index;
    steps.forEach((section,i)=>section.hidden=i!==active);
    for(const button of nav.querySelectorAll('button'))button.setAttribute('aria-current',Number(button.dataset.step)===active?'step':'false');
    controls.hidden=active>=3;back.hidden=active===0||active>2;next.hidden=active>=2;
    next.textContent=active===1?'Salva e confronta →':'Verifica colonne →';
    status.textContent='';container.scrollTop=0;if(index===3)refreshGraph();if(index===4)table.refresh();
    if(focus)steps[index].querySelector('h3').focus({preventScroll:true});
    return true;
   }catch(error){status.textContent=error.message;return false;}
  }
  for(const [i,[label]] of stages.entries()){
   const button=document.createElement('button'),number=document.createElement('span');
   if(i<3){number.textContent=String(i+1);number.setAttribute('aria-hidden','true');button.append(number);}
   button.append(document.createTextNode(label));
   button.dataset.step=String(i);button.addEventListener('click',()=>show(i));(i<3?workflow:outputs).append(button);
  }
  dialog.addEventListener('change',e=>{
   if(active!==1)return;
   if(e.target.matches('[data-cmp-delimiter],[data-cmp-header],[data-cmp-kind]')){
    try{renderPreview();}catch(error){preview.replaceChildren();status.textContent=error.message;}
   }else refreshMapping();
  });
  back.addEventListener('click',()=>show(active-1));
  next.addEventListener('click',()=>{
   if(active===0){show(1);return;}
   if(!show(2))return;
   const save=$('[data-cmp-import]'),run=$('[data-cmp-run]');
   if(!save.disabled)save.click();
   if(!run.disabled)run.click();
  });
  show(active,false);
  return{show,refreshGraph,refreshTable:table.refresh,tableSnapshot:table.snapshot};
 }
 window.ComparisonWizard={install};
})();
