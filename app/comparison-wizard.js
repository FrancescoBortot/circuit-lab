/* Preview and validate the actual import settings without saving observations. */
(() => {
 'use strict';
 function install(dialog,{saved=false,dirty=()=>{},validate=()=>{},hasPlot=()=>false,previewGraph=()=>null,tableSpec=()=>null}={}){
  const $=s=>dialog.querySelector(s),fields=[...dialog.querySelectorAll('.comparison-fields')],steps=[0,1,2,3,4].map(()=>document.createElement('section'));
  const nav=document.createElement('nav'),preview=document.createElement('div'),status=$('[data-cmp-status]');
  let active=saved?2:0,suggestedRaw=saved?$('[data-cmp-raw]').value:null;
  nav.className='student-import-steps';nav.setAttribute('aria-label','Passaggi del confronto dati');
  const stages=[
   ['Dati','Scegli le misure','Apri un CSV oppure incolla la tabella completa di intestazioni.'],
   ['Colonne e incertezze','Associa colonne e unità','Se hai una colonna di incertezze standard, associala per ottenere i residui normalizzati.'],
   ['Confronto','Confronta col modello','Salva la tabella e calcola il confronto con il circuito attuale.'],
   ['Grafico ed esportazione','Prepara il grafico','Personalizza la legenda e il design nell’anteprima.'],
   ['Tabella','Prepara la tabella','Imposta precisione, stile e intestazioni, poi scarica l’immagine.']
  ];
  steps.forEach((section,i)=>{
   section.className='student-import-step';section.dataset.importStep=String(i);
   const h=document.createElement('h3'),p=document.createElement('p');
   h.textContent=stages[i][1];h.tabIndex=-1;p.textContent=stages[i][2];section.append(h,p);
  });
  const table=window.ComparisonTable.install(steps[4],tableSpec);
  const instrumentNote=$('[data-cmp-instrument]');
  steps[0].append(fields[0],$('[data-cmp-raw]'));if(instrumentNote)steps[0].append(instrumentNote);
  const help=$('.comparison-help');if(help)steps[0].append(help);
  const primary=fields[1],advanced=document.createElement('details');
  advanced.innerHTML='<summary>Formato CSV e impostazioni avanzate</summary><div class="comparison-fields"></div>';
  for(const name of ['header','delimiter','decimal','phase','side'])advanced.lastElementChild.append($('[data-cmp-'+name+']').closest('label'));
  steps[1].append(primary,preview,advanced);
  const baselineFields=$('[data-cmp-baseline-fields]');if(baselineFields)steps[1].append(baselineFields);
  const independent=$('[data-cmp-independent]')?.closest('label');if(independent)steps[1].append(independent);
  const output=$('.flow-actions'),files=document.createElement('div'),graph=document.createElement('div');
  output.classList.add('comparison-primary-actions');files.className='flow-actions comparison-file-actions';
  for(const name of ['csv','report','original'])files.append($('[data-cmp-'+name+']'));
  const fileDetails=document.createElement('details');fileDetails.className='comparison-extra';
  fileDetails.innerHTML='<summary>Dati, CSV e relazione</summary>';fileDetails.append(files);
  graph.className='comparison-export-actions';
  const options=dialog.querySelector('[data-plot-export-options]');if(options)graph.append(options);
  graph.append($('[data-cmp-png]'),$('[data-cmp-svg]'),$('[data-cmp-source]'));
  const labels=document.createElement('div');labels.className='comparison-fields';
  labels.innerHTML='<label>Titolo facoltativo<input maxlength="120" data-cmp-graph-title placeholder="Nome dei dati e del circuito"></label>'+
   '<label>Etichetta X facoltativa<input maxlength="60" data-cmp-graph-x placeholder="Grandezza ricavata dall’analisi"></label>'+
   '<label>Etichetta Y facoltativa<input maxlength="60" data-cmp-graph-y placeholder="Grandezza ricavata dall’analisi"></label>';
  const figure=document.createElement('div');figure.className='comparison-export-preview';figure.setAttribute('aria-label','Anteprima del grafico esportato');
  const residualHint=document.createElement('p');residualHint.setAttribute('data-cmp-export-residual-hint','');
  steps[3].append(labels,graph,residualHint,figure);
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
  for(const selector of ['.comparison-kind-note','.comparison-fit-controls','[data-cmp-mapping]','[data-cmp-summary]']){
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
  const container=document.createElement('div');container.className='comparison-stage-body';container.append(...steps);
  $('.dialog-heading').after(nav);dialog.append(container,status,controls);status.setAttribute('role','status');
  function renderPreview(){
   const raw=$('[data-cmp-raw]').value;if(new TextEncoder().encode(raw).length>200000)throw Error('Dati ammessi fino a 200 kB.');
   const delimiter=$('[data-cmp-delimiter]').value,table=window.RCAnalysis.rows(raw,delimiter==='tab'?'\t':delimiter),header=$('[data-cmp-header]').checked;
   if(table.rows.length<(header?3:2))throw Error('Inserisci almeno due righe di dati oltre all’eventuale intestazione.');
   const instrument=window.RCAnalysis.instrumentTable(window.RCAnalysis.rows(raw));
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
    for(const[key,name]of [['xColumn','x'],['yColumn','y'],['sigmaColumn','sigma'],['phaseColumn','phase']])$('[data-cmp-'+name+']').value=hints[key]===null?'':hints[key]+1;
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
    summary.textContent=n?n+' su '+points.length+' misure con u standard positiva. I residui saranno normalizzati.':
     (format.sigmaColumn===null?'Scegli la colonna di u se presente nel CSV.':'La colonna scelta non contiene valori positivi di u.');
    summary.dataset.ready=String(Boolean(n));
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
    back.disabled=active===0;next.hidden=active===4;
    next.textContent=active===2?'Prepara grafico →':active===3?'Prepara tabella →':'Continua →';
    status.textContent='';container.scrollTop=0;if(index===3)refreshGraph();if(index===4)table.refresh();
    if(focus)steps[index].querySelector('h3').focus({preventScroll:true});
   }catch(error){status.textContent=error.message;}
  }
  for(const [i,[label]] of stages.entries()){
   const button=document.createElement('button'),number=document.createElement('span');
   number.textContent=String(i+1);button.append(number,document.createTextNode(label));
   button.dataset.step=String(i);button.addEventListener('click',()=>show(i));nav.append(button);
  }
  dialog.addEventListener('change',e=>{
   if(active!==1)return;
   if(e.target.matches('[data-cmp-delimiter],[data-cmp-header],[data-cmp-kind]')){
    try{renderPreview();}catch(error){preview.replaceChildren();status.textContent=error.message;}
   }else refreshMapping();
  });
  back.addEventListener('click',()=>show(Math.max(0,active-1)));next.addEventListener('click',()=>show(Math.min(4,active+1)));show(active,false);
  return{show,refreshGraph,refreshTable:table.refresh};
 }
 window.ComparisonWizard={install};
})();
