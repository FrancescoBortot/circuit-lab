/* Quick guided measurements stored alongside the existing experimental datasets. */
(() => {
 'use strict';
 const A=window.LabCaptureModel,D=window.ComparisonData,L=window.LabModel,lab=window.GuidedLab;
 const launch=document.querySelector('[data-open-lab-capture]'),dialog=document.querySelector('[data-lab-capture]');
 const $=name=>dialog.querySelector('[data-capture-'+name+']');
 const experience=$('experience'),recipe=$('section'),table=$('table'),status=$('status'),pageSize=16;
 let entry,section,state,dirty=false,page=0,timer,epoch,openingAnalysis,addingPhotos=false,hasSummary=false,ownsFullscreen=false;
 const lastRecipe=new Map(),editedReadings=new Set();
 const checkButton=$('check'),checkStatus=$('check-status');
 const limitFormat=new Intl.NumberFormat('it-IT',{maximumSignificantDigits:3});
 let checking=false,checkTimer,checkMessage='',singleWarning='',recordedSupply=null;
 const option=(value,label)=>Object.assign(document.createElement('option'),{value,textContent:label});
 const groups=new Map();
 for(const item of L.CATALOG){
  const label=item.group?'Attività integrative':'Giornata '+item.day;
  if(!groups.has(label)){
   const group=document.createElement('optgroup');group.label=label;groups.set(label,group);experience.append(group);
  }
  groups.get(label).append(option(item.id,item.name));
 }
 const say=(message,error=false)=>{status.textContent=message||'Salvataggio automatico';status.toggleAttribute('data-error',error);};
 function input(value,label,row,col){
  const el=Object.assign(document.createElement('input'),{
   type:'text',inputMode:'decimal',autocomplete:'off',value:value||'',maxLength:48
  });
  el.setAttribute('aria-label',label);
  el.dataset.row=row;el.dataset.col=col;return el;
 }
 function units(items,value,column){
  const el=document.createElement('select');el.setAttribute('aria-label','Unità · '+items.label);
  for(const unit of items.units)el.append(option(unit,unit));
  el.value=items.units.includes(value)?value:items.initial;el.dataset.unit=column;
  el.disabled=items.units.length===1;
  return el;
 }
 function add(parent,tag,...children){
  const el=document.createElement(tag);el.append(...children);parent.append(el);return el;
 }
 const currentRecord=()=>!section.fields&&lab.document().comparisonStudy?.records?.[A.recordId(entry.id,section)];
 function updateAction(){
  const doc=lab.document(),saved=doc.comparisonStudy;
  const supporting=Boolean(saved?.capture?.[A.slot(entry.id,section)]?.rows.some(row=>row.some(Boolean)))||hasSummary;
  $('analyse').hidden=!currentRecord()&&!supporting;
  const other=doc.experiment!==entry.id;
  $('analyse').textContent=other?'Apri esperienza e analisi':'Apri in Analisi dati';
  $('clear').hidden=Boolean(section.fields)||!state.rows.some(row=>row.some(value=>value.trim()));
 }
 const extraTable=$('extra-table'),sigmaFormat=new Intl.NumberFormat('it-IT',{maximumSignificantDigits:1});
 const visibleColumns=()=>{
  const base=A.columns(section,state.mode);
  return [...base.map((column,index)=>({...column,index})).filter(column=>!column.detail),...A.auxiliaryColumns(section,state.mode),
   ...(state.showRanges&&!section.fields?A.rangeColumns(section,state.mode).flatMap((column,index)=>column.reading===null?[]:[{...column,index:index+base.length,scale:index}]):[])];
 };
 const extraColumns=()=>A.columns(section,state.mode).map((column,index)=>({...column,index})).filter(column=>
  column.detail==='sigma'?state.uncertainty!=='off':column.detail&&state.includePhase);
 const unitY=()=>section.kind==='bode'&&state.mode!=='gain'?'dB':state.units[section.pair?2:1];
 function instrumentSelect(index,label){
  const control=document.createElement('select');control.append(option('','Scegli'));
  for(const id of A.instrumentsFor(A.scaleUnit(section,state,index)))
   control.append(option(id,A.instrumentNames[id].replace(/ (MTX 3292|U1232A)$/,'')));
  control.value=A.instrumentFor(section,state,index);control.dataset.instrumentIndex=index;
  control.setAttribute('aria-label','Strumento · '+label);
  return control;
 }
 function scaleControl(index,value,label,row=-1,column=-1){
  const unit=A.scaleUnit(section,state,index),instrument=A.instrumentFor(section,state,index);
  const title='Scala · '+label;
  const options=A.meterScales(instrument,unit);
  let control;
  if(options.length){
   control=document.createElement('select');
   control.append(option('',row>=0&&!section.fields?'Scala comune':'Scegli scala'),...options.map(item=>option(item,item)));
   const canonical=options.find(item=>A.sameMeterScale(item,value,unit));
   if(value&&!canonical)control.append(option(value,value+' · verifica'));
   control.value=canonical||value||'';
   control.dataset.row=row;control.dataset.col=column;
   control.setAttribute('aria-label',title);
  }else{
   control=input(value,title,row,column);control.inputMode='text';
   control.placeholder=instrument==='scope'?(A.horizontalUnit(unit)?'Es. 500 µs/div':'Es. 200 mV/div'):
    row>=0&&!section.fields?'Scala comune':unit||'';
  }
  if(row<0){
   delete control.dataset.row;delete control.dataset.col;
   control.dataset.defaultRange=index;
  }
  return control;
 }
 function updateSigmaPreview(){
  if(state.uncertainty!=='auto')return;
  const changes=A.scaleChanges(section,state);
  for(const output of extraTable.querySelectorAll('[data-sigma-scalar]')){
   const index=Number(output.dataset.sigmaScalar);
   const sigma=A.scalarSigma(section.fields[index],state,index,changes);
   output.textContent=sigma===null?'—':sigmaFormat.format(sigma);
  }
  for(const output of extraTable.querySelectorAll('[data-sigma-row],[data-sigma-x]')){
   const x=output.dataset.sigmaX!==undefined,row=state.rows[Number(x?output.dataset.sigmaX:output.dataset.sigmaRow)]||[];
   let sigma=null;
   try{sigma=x?A.seriesReadingSigma(section,state,row,0,changes):
    A.automaticSigma(section,state,row,{absolute:section.kind==='charge'&&Boolean(row[2]?.trim()),changes});}
   catch{output.textContent='Scala da controllare';continue;}
   output.textContent=sigma===null?'—':sigmaFormat.format(sigma);
  }
 }
 function renderExtras(size=0){
  const advanced=$('advanced'),common=$('common-scales');
  const meter=A.meterTargets(section).length>0;
  const scope=section.fields?meter||state.units.some(unit=>A.instrumentsFor(unit).length):A.canEstimate(section,state.mode);
  advanced.hidden=Boolean(section.fields)&&!scope;
  $('meter-options').hidden=Boolean(section.fields);
  common.hidden=Boolean(section.fields);common.replaceChildren();
  if(!section.fields)for(const [index,column] of A.rangeColumns(section,state.mode).entries()){
   if(column.reading===null)continue;
   const group=add(common,'div');group.className='capture-instrument-group';
   const label=A.instrumentFor(section,state,index)==='scope'?(A.horizontalUnit(A.scaleUnit(section,state,index))?'s/div':'V/div'):'Scala';
   add(group,'strong',column.name);
   add(group,'label','Strumento',instrumentSelect(index,column.name));
   add(group,'label',label,scaleControl(index,state.defaultRanges[index],column.name));
  }
  $('detail-label').textContent=section.kind==='bode'?'Incertezza e fase':'Incertezza';
  $('phase-row').hidden=section.kind!=='bode';$('phase').checked=state.includePhase;
  const auto=$('uncertainty').querySelector('[value=auto]');
  auto.disabled=!scope;auto.hidden=!scope;$('uncertainty').value=state.uncertainty;
  $('uncertainty').querySelector('[value=manual]').hidden=Boolean(section.fields);
  const method=$('method');
  method.hidden=state.uncertainty!=='auto';
  method.textContent='Per l’oscilloscopio, σ di lettura è 0,1 div / √6 e si moltiplica per √2 per gli intervalli di tempo. '+
   'Se cambia scala, si aggiunge in quadratura il 3% della lettura diviso per √6. Per i multimetri si usano i digit della scala scelta e, se la scala varia, anche la percentuale della lettura.';
  if(section.fields){
   const show=state.uncertainty==='auto';
   $('extra-scroll').hidden=!show;extraTable.replaceChildren();
   if(show){
    const head=add(add(extraTable,'thead'),'tr');
    for(const text of ['Grandezza','σ','Unità'])add(head,'th',text).scope='col';
    const body=add(extraTable,'tbody');
    section.fields.forEach((field,i)=>{
     if(!field.units.some(unit=>A.instrumentsFor(unit).length))return;
     const row=add(body,'tr');add(row,'th',field.label).scope='row';
     add(row,'td').dataset.sigmaScalar=i;add(row,'td',state.units[i]);
    });
   }
   return;
  }
  const columns=extraColumns();
  const xSigma=state.uncertainty==='auto'&&['time','vtc',...D.currentKinds].includes(section.kind);
  $('extra-scroll').hidden=!columns.length&&!xSigma;
  extraTable.replaceChildren();
  if(!columns.length&&!xSigma)return;
  const top=add(add(extraTable,'thead'),'tr');
  add(top,'th','Riga').scope='col';
  if(xSigma)add(top,'th','σ '+section.x+' ('+state.units[0]+')').scope='col';
  columns.forEach(column=>{
   const unit=column.detail==='sigma'?unitY():'°';
   add(top,'th',column.label+' ('+unit+')').scope='col';
  });
  const body=add(extraTable,'tbody');
  for(let row=page*pageSize;row<Math.min(size,(page+1)*pageSize);row++){
   const tr=add(body,'tr');add(tr,'th',String(row+1)).scope='row';
   if(xSigma)add(tr,'td').dataset.sigmaX=row;
   for(const column of columns){
    const td=add(tr,'td');
    if(column.detail==='sigma'&&state.uncertainty==='auto')td.dataset.sigmaRow=row;
    else td.append(input(state.rows[row]?.[column.index],column.label+' · riga '+(row+1),row,column.index));
   }
  }
  updateSigmaPreview();
 }
 function renderMeters(){
  const targets=A.meterTargets(section),list=$('meter-list');list.replaceChildren();
  $('meters').hidden=!targets.length||!state.meters?.length;
  if(!targets.length)return;
  $('meter-add').disabled=(state.meters?.length||0)>=8;
  for(const [index,profile] of (state.meters||[]).entries()){
   const card=add(list,'fieldset');add(card,'legend','Scala '+(index+1));
   const inputs=add(card,'div');inputs.className='capture-scale-fields';
   ['Modello','Funzione','Scala','Risoluzione','Accuratezza (% lettura)','Digit','Lettura'].forEach((label,column)=>{
    let control;
    if(column===1||column===6){
     control=document.createElement('select');
     const choices=column===1?Object.entries(A.meterFunctions).map(([id,[label]])=>[id,label]):targets;
     control.append(option('',column===1?'Scegli funzione':'Tutte con questa scala'),...choices.map(([id,text])=>option(id,text)));
     control.value=profile[column];
    }else{
     control=document.createElement('input');control.maxLength=48;control.value=profile[column];
     control.placeholder=({2:'Es. 6 V',3:'Es. 1 mV',4:'Es. 0,1',5:'Es. 3'})[column]||'';
    }
    control.addEventListener(column===1||column===6?'change':'input',()=>{
     profile[column]=control.value;updateSigmaPreview();change();
    });
    add(inputs,'label',label,control);
   });
   const remove=add(card,'button','Rimuovi scala');remove.type='button';remove.className='button';
   remove.addEventListener('click',()=>{state.meters.splice(index,1);renderMeters();updateSigmaPreview();change();});
  }
 }
 function checkLabel(issue){
  if(issue.reason==='numero')return 'Controlla il formato del numero.';
  if(issue.reason==='positivo')return 'Per il Bode serve un’ampiezza maggiore di zero.';
  if(issue.reason==='scala')return 'La lettura supera la scala indicata ('+issue.scale+').';
  return (issue.magnitude?'Modulo indicativo da ':'Intervallo indicativo da ')+
   limitFormat.format(issue.low)+' a '+limitFormat.format(issue.high)+' '+issue.unit+'.';
 }
 function showCheckMessage(target){
  const detail=target?.hasAttribute('data-review-reading')?target.title:singleWarning;
  const text=detail?checkMessage+' '+detail:checkMessage;
  if(checkStatus.textContent!==text)checkStatus.textContent=text;
 }
 function reviewReadings(reveal=false){
  clearTimeout(checkTimer);
  checkStatus.hidden=!checking;
  checkButton.setAttribute('aria-pressed',String(checking));
  if(!checking){
   for(const cell of dialog.querySelectorAll('input[data-review-reading]')){
    cell.removeAttribute('data-review-reading');cell.removeAttribute('title');cell.removeAttribute('aria-description');
   }
   return;
  }
  const supply=section.id==='banco'?A.numericReading(state,0):recordedSupply;
  const {issues,checked}=A.checkReadings(entry.id,section,state,supply);
  const first=issues[0];
  if(reveal&&!section.fields&&first?.row!==undefined&&Math.floor(first.row/pageSize)!==page){
   page=Math.floor(first.row/pageSize);render();return;
  }
  const messages=new Map(issues.map(issue=>[issue.setup===undefined?issue.row+':'+issue.column:'setup:'+issue.setup,checkLabel(issue)]));
  for(const cell of dialog.querySelectorAll('input[data-row],input[data-setup-index]')){
   const key=cell.dataset.setupIndex===undefined?cell.dataset.row+':'+cell.dataset.col:'setup:'+cell.dataset.setupIndex;
   const message=messages.get(key);
   if(message){
    cell.dataset.reviewReading='';cell.title=message;cell.setAttribute('aria-description',message);
   }else if(cell.hasAttribute('data-review-reading')){
    cell.removeAttribute('data-review-reading');cell.removeAttribute('title');cell.removeAttribute('aria-description');
   }
  }
  checkMessage=issues.length?(issues.length===1?'1 valore da ricontrollare.':issues.length+' valori da ricontrollare.'):
   checked?($('limits').hidden?'Nessun valore da ricontrollare.':'Verifica i limiti della scheda.'):'Nessuna misura da controllare.';
  singleWarning=issues.length===1?checkLabel(first):'';
  showCheckMessage(document.activeElement);
 }
 checkButton.addEventListener('click',()=>{checking=!checking;reviewReadings(checking);});
 // In a multi-column log the quantity and unit belong to the column header.
 let activeColumn;
 table.addEventListener('focusin',event=>{
  if(table.classList.contains('capture-singles'))return;
  const cell=event.target.closest('td,th');
  if(!cell)return;
  activeColumn?.classList.remove('capture-current');
  activeColumn=table.querySelector('thead tr')?.children[Array.from(cell.parentElement.children).indexOf(cell)];
  activeColumn?.classList.add('capture-current');
 });
 table.addEventListener('focusout',()=>{activeColumn?.classList.remove('capture-current');activeColumn=null;});
 dialog.addEventListener('focusin',event=>{if(checking)showCheckMessage(event.target);});
 function updateConditions(){
  const limits=A.sheetLimits(entry.id,section,state);
  $('limits').hidden=!limits.length;
  $('limits').textContent=limits.length?limits[0].reason+'. Fuori specifica, dati conservati. Righe '+limits.map(item=>item.row+1).join(', ')+'.':'';
  const index=A.cableIndex(section);
  $('cable').hidden=index<0;
  if(index<0)return;
  $('subtract').checked=Boolean(state.subtractCable);
  const values=section.fields.flatMap((f,row)=>{
   if(row===index||f.initial!=='pF'||A.numericReading(state,row)===null)return [];
   const value=A.modelReading(section,state,row);
   return [f.label+' = '+(value>0?L.format(value,'F',6):'verifica il fondo')];
  });
  const hint=state.subtractCable?'Deseleziona per valori già corretti.':'Valori già corretti. Il fondo resta annotato.';
  $('effective').textContent=[hint,...values].join(' · ');
 }
 $('subtract').addEventListener('change',()=>{
  state.subtractCable=$('subtract').checked;change();
 });
 function render(){
  updateConditions();
  table.classList.toggle('capture-singles',Boolean(section.fields));
  const columns=visibleColumns();
  table.replaceChildren();
  const head=add(table,'thead'),top=add(head,'tr');
  const body=add(table,'tbody');
  $('mode-row').hidden=section.kind!=='bode';
  $('range-row').hidden=Boolean(section.fields)||!A.rangeColumns(section,state.mode).some(column=>column.reading!==null);
  $('mode').value=state.mode;$('conditions').value=state.conditions;$('ranges').checked=state.showRanges;
  const setup=$('setup');setup.replaceChildren();
  (section.inputs||[]).forEach((label,index)=>{
   if(section.kind==='bode'&&state.mode==='gain')return;
   const control=input(state.inputs[index],label,-1,-1);
   delete control.dataset.row;delete control.dataset.col;control.dataset.setupIndex=index;add(setup,'label',label,control);
  });
  renderReuse();
  $('note').textContent=entry.id==='mos-iv'&&section.id==='banco'?
   'Per Q registra VGS a monte di R₁ e ID nella stessa configurazione. Per la prova di carico riporta VGS e ID con il voltmetro al gate.':section.hint||(section.fields?'Inserisci le letture disponibili. Le altre celle possono restare vuote.':
   'Scrivi o incolla le misure da Excel. Usa Invio per passare alla riga successiva.');
  $('pager').hidden=Boolean(section.fields);
  table.setAttribute('aria-label',section.name);
  $('conditions').placeholder=section.kind==='mosOutput'?'Es. VGS = 2,3 V':
   section.kind==='mosTransfer'?'Es. VDS = 5 V':'Es. sonda ×10';
  if(section.fields){
   renderExtras();
   const labels=section.logicInputs?['Stati A B','A impostato (V)','B impostato (V)','Y misurata','Unità','Strumento','Scala']:
    ['Grandezza','Valore','Unità','Strumento','Scala'];
   for(const title of labels)add(top,'th',title).scope='col';
   section.fields.forEach((field,row)=>{
    const tr=add(body,'tr');add(tr,'th',section.logicInputs?['00','01','10','11'][row]:field.label).scope='row';
    if(section.logicInputs)for(const [i,name] of ['A','B'].entries())
     add(tr,'td',input(state.rows[row]?.[i+1],name+' impostato (V) · '+['00','01','10','11'][row],row,i+1));
    add(tr,'td',input(state.rows[row]?.[0],field.label,row,0));
    add(tr,'td',units(field,state.units[row],row));
    if(A.instrumentsFor(state.units[row]).length){
     add(tr,'td',instrumentSelect(row,field.label));
     add(tr,'td',scaleControl(row,state.scales[row],field.label,row,-1));
    }else{
     add(tr,'td','—');add(tr,'td','—');
    }
    const cells=[...tr.children];
    cells.forEach((td,i)=>{td.dataset.caption=labels[i];});
    if(cells.at(-2).querySelector('select')){
     const toggle=add(cells[0],'button','Strumento e scala');
     toggle.type='button';toggle.className='capture-instrument-toggle';
     const expand=open=>{toggle.setAttribute('aria-expanded',String(open));tr.classList.toggle('show-meter',open);};
     expand(Boolean(state.instruments?.[row]||state.scales[row]));
     toggle.addEventListener('click',()=>expand(!tr.classList.contains('show-meter')));
    }
   });
  }else{
   add(top,'th','#').scope='col';
   columns.forEach(column=>{
    const label=add(top,'th',column.label);label.scope='col';
    if(column.units)add(label,'div',units(column,state.units[column.index],column.index)).className='capture-unit';
    else if(column.axis){
     const yIndex=section.pair?2:1;
     add(label,'small',state.units[yIndex]).className='capture-unit';
    }
   });
   const size=Math.max(6,Math.min(5000,state.rows.length+1)),last=Math.max(0,Math.ceil(size/pageSize)-1);
   page=Math.min(page,last);
   for(let row=page*pageSize;row<Math.min(size,(page+1)*pageSize);row++){
    const tr=add(body,'tr');add(tr,'th',String(row+1)).scope='row';
    columns.forEach(column=>{
     const el=column.range?scaleControl(column.scale,state.rows[row]?.[column.index],column.name+' · riga '+(row+1),row,column.index):
      input(state.rows[row]?.[column.index],column.label+' · riga '+(row+1),row,column.index);
     if(section.kind==='bode'&&state.mode==='amplitudes'&&column.index===1&&state.inputs[0]?.trim())el.placeholder='Da sopra';
     add(tr,'td',el);
    });
   }
   $('page').textContent=last?'Pagina '+(page+1)+' di '+(last+1):'';
   $('page').parentElement.hidden=!last;
   $('prev').disabled=page===0;$('next').disabled=page===last;
   $('rows').disabled=size>=5000;
   renderExtras(size);
  }
  renderMeters();updateSigmaPreview();renderEstimates();updateAction();
  if(checking)reviewReadings();
 }
 const guideButton=$('guide-toggle'),guidePanel=$('guide'),guideChoice=$('guide-choice');
 let guides=[],guideField=null,guideReturn=null;
 function setGuideExpanded(expanded){
  const label=expanded?'Chiudi guida':'Come si misura?';
  guidePanel.hidden=!expanded;
  guideButton.setAttribute('aria-expanded',String(expanded));
  guideButton.setAttribute('aria-label',label);
  $('guide-toggle-label').textContent=label;
  $('guide-toggle-short').textContent=expanded?'Chiudi':'Guida';
 }
 function closeGuide(restore=false){
  setGuideExpanded(false);
  $('guide-schematic').replaceChildren();
  if(restore){
   const cell=guideReturn&&table.querySelector('[data-row="'+guideReturn.row+'"][data-col="'+guideReturn.column+'"]');
   (cell||guideButton).focus();
  }
 }
 function renderGuide(){
  const step=guides[Number(guideChoice.value)];
  if(!step)return;
  const doc=lab.document(),context=doc.experiment===entry.id?doc:L.selectExperience(doc,entry.id);
  let svg;
  try{svg=window.MeasurementGuideUI.preview(window.MeasurementGuide.captureContext(context,entry.type,step),step);}catch{svg=null;}
  const schematic=$('guide-schematic');
  schematic.replaceChildren();
  schematic.hidden=!svg;
  if(svg)schematic.append(svg);
  $('guide-mode').textContent=step.mode;
  $('guide-detail').textContent=svg?(step.detail||'Collega i puntali ai punti evidenziati.'):
   'I punti di questa misura non sono disponibili nello schema della configurazione attuale.';
  $('guide-points').replaceChildren();
  if(svg)for(const point of step.points){
   const item=add($('guide-points'),'li');
   add(item,'strong',point.role);item.append(' · '+point.label);
  }
 }
 function rememberGuideCell(target){
  if(!table.contains(target))return;
  const {row,col}=target.dataset;
  if(row===undefined||col===undefined||Number(col)<0)return;
  guideReturn={row,column:col};
  if(!section.fields||col==='0')guideField=Number(section.fields?row:col);
 }
 table.addEventListener('focusin',event=>rememberGuideCell(event.target));
 guideButton.addEventListener('pointerdown',()=>rememberGuideCell(document.activeElement));
 guideButton.addEventListener('click',()=>{
  if(!guidePanel.hidden){closeGuide(true);return;}
  if(!guides.length)return;
  rememberGuideCell(document.activeElement);
  guideChoice.replaceChildren(...guides.map((step,i)=>option(String(i),step.title)));
  guideChoice.value=String(Math.max(0,guides.findIndex(step=>guideField!==null&&step.field===guideField)));
  $('guide-choice-row').hidden=guides.length===1;
  setGuideExpanded(true);
  renderGuide();
 });
 guideChoice.addEventListener('change',renderGuide);
 function load(){
  const doc=lab.document(),banks=doc.comparisonStudy?.capture;
  const saved=banks?.[A.slot(entry.id,section)];
  recordedSupply=A.numericReading(banks?.[entry.id+':banco'],0);
  const basis=A.defaults(section,saved?.mode);
  if(A.cableIndex(section)>=0&&saved)basis.subtractCable=false;
  if(entry.id==='mos-iv'&&section.id==='banco'&&saved?.units.length===5&&A.numericReading(saved,1)===null)basis.legacyGate=true;
  basis.inputs=A.suggestedInputs(doc,entry.id,section);
  const definitions=A.columns(section,basis.mode);
  const detail=saved?A.detailsFor(section,saved):null;
  state=saved?{...basis,...saved,uncertainty:detail.uncertainty,includePhase:detail.includePhase,
   units:basis.units.map((unit,i)=>definitions[i]?.units?.includes(saved.units[i])?saved.units[i]:unit)}:basis;
  $('options').open=false;
  $('meters').open=false;
  $('meter-options').open=!matchMedia('(max-width:620px)').matches;
  closeGuide();
  guideField=null;guideReturn=null;
  const params=doc.circuits[entry.type]||L.defaults(entry.type);
  guides=window.MeasurementGuide.forCapture(entry.id,section.id,params);
  guideButton.hidden=!guides.length;
  if(!saved&&section.id==='livelli'&&L.semiconductor.extra.isLogic(entry.type)){
   const previous=doc.extraStudy?.records?.[entry.type]?.voltages;
   if(previous)state.rows=previous.map(value=>[value==null?'':String(value)]);
  }
  page=0;dirty=false;editedReadings.clear();render();
  say(saved?'Misure salvate':'');
 }
 function selectEntry(id){
  entry=L.CATALOG.find(item=>item.id===id);
  const saved=lab.document().comparisonStudy?.capture||{};
  recipe.replaceChildren(...A.sections(id).filter(section=>!section.legacy||saved[A.slot(id,section)])
   .map(section=>option(section.id,section.name)));
  renderPhotos();
  section=A.sections(id).find(item=>item.id===lastRecipe.get(id))||A.sections(id)[0];recipe.value=section.id;experience.value=id;load();
 }
 function renderEstimates(){
  const doc=lab.document(),rows=A.results(doc,entry.id),tables=A.reportTables(doc,entry.id),list=$('estimate-list');
  hasSummary=tables.length>0;
  $('estimates').hidden=!rows.length&&!tables.length;list.replaceChildren();
  $('summary-tables').replaceChildren(...tables.map(window.ComparisonTable.captureTable));
  for(const [label,value,unit] of rows){
   add(list,'dt',label);add(list,'dd',L.format(value,unit,5));
  }
 }
 function renderReuse(){
  const panel=$('reuse');panel.replaceChildren();panel.hidden=true;
  const from=entry.id==='bandwidth'?'inverting':entry.id==='mos-amplifier'?'mos-iv':null;
  if(!from||section.id!=='banco')return;
  const prior=lab.document().comparisonStudy?.capture?.[from+':banco'];
  if(!prior)return;
  const gate=A.qGate(prior);
  const indexes=(from==='inverting'?[2,3]:[2,3,4]).filter(i=>from==='mos-iv'&&i===2?gate!==null:prior.rows[i]?.[0]?.trim());
  if(!indexes.length)return;
  panel.hidden=false;
  if(from==='mos-iv'){
   add(panel,'span','Q della giornata 5 · '+indexes.map(i=>
    section.fields[i].label+' '+(i===2?L.format(gate,'V',6):prior.rows[i][0]+' '+prior.units[i])).join(' · '));
   return;
  }
  const missing=indexes.filter(i=>!state.rows[i]?.[0]?.trim());
  if(!missing.length){panel.hidden=true;return;}
  const button=add(panel,'button','Riprendi R₁ e Rf dalla giornata 1');button.type='button';button.className='button';
  button.addEventListener('click',()=>{
   for(const i of missing){
    state.rows[i]=prior.rows[i].slice();state.units[i]=prior.units[i];state.scales[i]=prior.scales[i]||'';
    if(prior.instruments?.[i]){
     state.instruments??=section.fields.map((_,j)=>A.instrumentFor(section,state,j));
     state.instruments[i]=prior.instruments[i];
    }
   }
   state.rows=Array.from(state.rows,row=>row||[]);state.scales=Array.from(state.scales,value=>value||'');
   render();change();
  });
 }
 function renderPhotos(){
  const photos=lab.document().comparisonStudy?.photos?.[entry.id]||[];
  $('photo-input').disabled=addingPhotos||photos.length>=4;
  $('photo-list').replaceChildren();
  for(const [index,photo] of photos.entries()){
   const item=add($('photo-list'),'li');
   const preview=new Image();preview.src='data:image/jpeg;base64,'+photo.data;preview.alt='';
   item.append(preview);
   const label=A.sections(entry.id).find(proof=>proof.id===photo.section)?.name;
   add(item,'span',[photo.name,label].filter(Boolean).join(' · '));
   const remove=add(item,'button','Rimuovi');remove.type='button';remove.className='button';remove.disabled=addingPhotos;
   remove.addEventListener('click',()=>{
    if(!window.confirm('Rimuovere la foto dal quaderno?'))return;
    try{writePhotos(photos.filter((_,i)=>i!==index));say('Foto rimossa.');}catch(error){say(error.message,true);}
   });
  }
 }
 function writePhotos(photos){
  if(lab.projectEpoch()!==epoch)throw Error('Il progetto è cambiato. Riapri la raccolta.');
  const study=lab.document().comparisonStudy||{version:1,records:{}};
  study.photos={...study.photos,[entry.id]:photos};
  lab.updateStudies({comparisonStudy:study});renderPhotos();
 }
 async function reducedPhoto(file,sectionId){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>25e6)
   throw Error('Scegli una foto JPEG, PNG o WebP fino a 25 MB.');
  const image=await createImageBitmap(file);
  try{
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
   for(const limit of [1600,1300,1000,800,600]){
    const scale=Math.min(1,limit/Math.max(image.width,image.height));
    canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const data=canvas.toDataURL('image/jpeg',.84).split(',')[1];
    if(data.length<=190000)return {name:file.name.slice(0,96),section:sectionId,width:canvas.width,height:canvas.height,data};
   }
   throw Error('La foto è troppo grande. Prova con un ritaglio.');
  }finally{image.close();}
 }
 $('photo-input').addEventListener('change',async event=>{
  const files=Array.from(event.target.files),id=entry.id,sectionId=section.id,sourceEpoch=epoch;
  event.target.value='';
  if(!files.length)return;
  const previous=lab.document().comparisonStudy?.photos?.[id]||[];
  if(previous.length+files.length>4){say('Puoi allegare fino a 4 immagini per esperienza.',true);return;}
  addingPhotos=true;renderPhotos();
  try{
   const photos=[];
   for(const file of files)photos.push(await reducedPhoto(file,sectionId));
   if(!dialog.open||entry.id!==id||epoch!==sourceEpoch||lab.projectEpoch()!==sourceEpoch)
    throw Error('Riprova ad allegare le foto nella stessa esperienza.');
   writePhotos([...previous,...photos]);say(lab.storageState().ok?'Foto salvate.':'Foto nella sessione attuale. Scarica il progetto JSON per conservarle.');
  }catch(error){say(error.message,true);}
  finally{addingPhotos=false;renderPhotos();}
 });
 function save(){
  clearTimeout(timer);
  if(!dirty)return true;
  if(lab.projectEpoch()!==epoch){say('Il progetto è cambiato. Riapri la raccolta per ripartire dal progetto attivo.',true);return false;}
  const doc=lab.document(),study=structuredClone(doc.comparisonStudy||{version:1,records:{}});
  while(state.rows.length&&!state.rows.at(-1).some(value=>value.trim()))state.rows.pop();
  study.capture={...study.capture,[A.slot(entry.id,section)]:state};
  let message='Misure salvate',draft=false,extraStudy;
  if(section.fields){
   const bad=state.rows.some(row=>row[0]?.trim()&&(()=>{try{A.number(row[0]);return false;}catch{return true;}})());
   if(bad){message='Bozza salvata. Correggi i valori non numerici per includerli nelle esportazioni.';draft=true;}
   if(section.id==='livelli'&&L.semiconductor.extra.isLogic(entry.type)&&!bad){
    const voltages=A.truthVoltages({...doc,comparisonStudy:study},entry.id);
    const context=doc.experiment===entry.id?doc:L.selectExperience(doc,entry.id);
    extraStudy=structuredClone(doc.extraStudy||{version:1,records:{}});
    extraStudy.records[entry.type]={voltages,vdd:context.circuits[entry.type].VDD};
   }
  }else{
   try{
    const candidate=A.toDataset(section,state),id=A.recordId(entry.id,section),prior=study.records[id];
    if(candidate){
     const context=doc.experiment===entry.id?doc:L.selectExperience(doc,entry.id);
     const unchanged=candidate.raw===prior?.raw&&JSON.stringify(candidate.format)===JSON.stringify(prior?.format);
     const axes={'data-cmp-graph-x':section.x,'data-cmp-graph-y':section.kind==='bode'?'Guadagno':section.y};
     const presentation=unchanged&&prior?.presentation?prior.presentation:{fields:axes};
     const note=candidate.format.captureUncertainty;
     const setup=(section.inputs||[]).flatMap((label,i)=>state.inputs[i]?.trim()?[label+' = '+state.inputs[i].trim()]:[]);
     const outside=A.sheetLimits(entry.id,section,state);
     const limits=outside.length?'Fuori specifica · righe '+outside.map(item=>item.row+1).join(', '):'';
     const conditions=[limits,...setup,state.conditions.trim(),candidate.format.captureInstruments,note].filter(Boolean).join(' · ').slice(0,500);
     const saved={...candidate,name:section.name,conditions,presentation,
      modelStamp:unchanged?prior.modelStamp:window.StudyContext.stamp(context)};
     delete saved.labels;
     if(D.storesRawOnly(id,saved.format,saved.raw))delete saved.points;
     study.records[id]=saved;study.active={...study.active,[A.base(entry.id,section)]:id};
     const withSigma=candidate.points.filter(point=>point.sigma!==undefined).length;
     message=candidate.points.length===1?'1 punto salvato':candidate.points.length+' punti salvati';
     if(state.uncertainty==='auto'&&withSigma<candidate.points.length)
      message+=' σ disponibile per '+withSigma+' punti. Verifica le scale o le specifiche strumentali.';
    }else{
     if(prior){
      delete study.records[id];
      const base=A.base(entry.id,section);
      if(study.active?.[base]===id)delete study.active[base];
     }
     message=state.rows.length?'Letture salvate. Completa una riga per mostrarla nel grafico.':'';
    }
   }catch(error){draft=true;message='Bozza salvata. '+error.message;}
  }
  try{
   const updates={comparisonStudy:study,...(extraStudy?{extraStudy}:{})};
   const warnings=section.fields?lab.updateCapture(entry.id,section,state,updates,editedReadings):[];
   if(!section.fields)lab.updateStudies(updates);
   if(warnings.length){
    message='Letture salvate. Valore fuori intervallo per il modello: '+warnings.join(', ')+'.';draft=true;
   }
   dirty=false;editedReadings.clear();renderEstimates();updateAction();
   if(!lab.storageState().ok){say('Misure nella sessione attuale. Scarica il progetto JSON per conservarle.',true);}
   else say(message,draft);
   return true;
  }catch(error){say(error.message,true);return false;}
 }
 function change(){
  updateConditions();
  dirty=true;updateAction();say('Salvataggio…');
  clearTimeout(timer);timer=setTimeout(save,650);
  if(checking){clearTimeout(checkTimer);checkTimer=setTimeout(reviewReadings,120);}
 }
 function write(row,column,value){
  while(state.rows.length<=row)state.rows.push([]);
  const data=state.rows[row];
  while(data.length<=column)data.push('');
  data[column]=value;
  if(state.legacyGate&&[1,2,5].includes(row)&&column===0)delete state.legacyGate;
  if(section.fields&&column===0)editedReadings.add(row);
 }
 function focus(row,column){
  dialog.querySelector('[data-row="'+row+'"][data-col="'+column+'"]')?.focus();
 }
 function switchMode(){
  const mode=$('mode').value;
  if(mode===state.mode)return;
  if(state.rows.some(row=>row.some(value=>value.trim()))){
   $('mode').value=state.mode;
   say('Per cambiare tra ampiezze e guadagno, svuota prima le celle della griglia.',true);
   return;
  }
  state={...state,mode,units:A.defaults(section,mode).units,defaultRanges:[]};
  delete state.instruments;
  if(state.uncertainty==='auto'&&!A.canEstimate(section,mode))state.uncertainty='off';
  render();change();
 }
 function openAt(id,sectionId,row,returnTo=launch){
  if(dialog.open||!lab.snapshot())return;
  epoch=lab.projectEpoch();openingAnalysis=false;checking=false;reviewReadings();selectEntry(id);
  const target=A.sections(id).find(item=>item.id===sectionId&&!item.legacy);
  if(target&&target!==section){section=target;recipe.value=target.id;load();}
  opener=returnTo;
  dialog.showModal();
  if(Number.isInteger(row))focus(row,0);
 }
 let opener=launch;
 launch.addEventListener('click',()=>openAt(lab.document().experiment));
 window.LabCaptureUI={openAt};
 experience.addEventListener('change',()=>{
  const id=experience.value;
  if(save())selectEntry(id);else experience.value=entry.id;
 });
 recipe.addEventListener('change',()=>{
  if(!save()){recipe.value=section.id;return;}
  section=A.sections(entry.id).find(item=>item.id===recipe.value);lastRecipe.set(entry.id,section.id);load();
 });
 $('mode').addEventListener('change',switchMode);
 $('ranges').addEventListener('change',()=>{state.showRanges=$('ranges').checked;render();change();});
 $('conditions').addEventListener('input',event=>{state.conditions=event.target.value;change();});
 $('uncertainty').addEventListener('change',()=>{
  state.uncertainty=$('uncertainty').value;render();change();
 });
 $('phase').addEventListener('change',()=>{state.includePhase=$('phase').checked;render();change();});
 function saveInput(el){
  if(el.dataset.defaultRange!==undefined){
   const index=Number(el.dataset.defaultRange);
   while(state.defaultRanges.length<=index)state.defaultRanges.push('');
   state.defaultRanges[index]=el.value;updateSigmaPreview();change();return;
  }
  const row=Number(el.dataset.row),column=Number(el.dataset.col);
  if(!Number.isInteger(row))return;
  if(column===-1){
   while(state.scales.length<=row)state.scales.push('');
   state.scales[row]=el.value;
  }else write(row,column,el.value);
  updateSigmaPreview();change();
 }
 dialog.addEventListener('input',event=>{if(event.target.tagName!=='SELECT')saveInput(event.target);});
 dialog.addEventListener('change',event=>{
  if(event.target.matches('select[data-default-range],select[data-col]')){saveInput(event.target);return;}
  const index=Number(event.target.dataset.instrumentIndex);
  if(!Number.isInteger(index))return;
  const current=A.instrumentFor(section,state,index);
  const count=section.fields?.length||A.rangeColumns(section,state.mode).length;
  state.instruments??=Array.from({length:count},(_,i)=>A.instrumentFor(section,state,i));
  state.instruments[index]=event.target.value;
  if(current!==event.target.value&&current){
   const convert=text=>{
    if(!text)return text;
    if(current==='scope'&&text.length<=43&&!/\/\s*div$/iu.test(text))return text+' /div';
    return text;
   };
   if(section.fields)state.scales=state.scales.map((text,i)=>i===index?convert(text):text);
   else{
    state.defaultRanges=state.defaultRanges.map((text,i)=>i===index?convert(text):text);
    const column=A.columns(section,state.mode).length+index;
    for(const row of state.rows)if(row[column])row[column]=convert(row[column]);
   }
  }
  render();change();
  dialog.querySelector('[data-instrument-index="'+index+'"]')?.focus({preventScroll:true});
 });
 table.addEventListener('change',event=>{
  const column=Number(event.target.dataset.unit);
  if(!Number.isInteger(column))return;
  const before=state.units[column],after=event.target.value;
  // A populated cell describes a measured quantity. A scale change converts its display.
  const factors={...D.X,...D.Y,kΩ:1e3,MΩ:1e6,F:1,'µF':1e-6,nF:1e-9,pF:1e-12};
  if(section.kind==='bode'&&state.mode==='gain'&&column===1&&state.rows.some(row=>row[1]?.trim())){
   event.target.value=before;say('Scegli l’unità del guadagno prima di compilare la colonna.',true);return;
  }
  if(factors[before]&&factors[after]){
   const indexes=section.fields?[0]:[column,...A.columns(section,state.mode).flatMap((c,j)=>
    c.axis==='y'&&column===(section.pair?2:1)?[j]:[])];
   const rows=section.fields?[state.rows[column]]:state.rows;
   try{
    const edit=rows.flatMap(row=>indexes.filter(i=>row?.[i]?.trim()).map(i=>{
     const value=A.number(row[i])*factors[before]/factors[after];
     if(!Number.isFinite(value))throw Error('Valore fuori scala.');
     return {row,i,value:String(Number(value.toPrecision(14)))};
    }));
    edit.forEach(({row,i,value})=>{row[i]=value;});
   }catch(error){event.target.value=before;say('Correggi i valori prima di cambiare unità.',true);return;}
  }
  state.units[column]=after;render();table.querySelector('[data-unit="'+column+'"]')?.focus();change();
 });
 function previewPaste(row,col,text,indexes){
  if(text.length>500000)throw Error('Incolla blocchi più piccoli, fino a 500 000 caratteri.');
  const mapped=col===0&&!section.fields?A.clipboardLogbook(section,state.mode,text,true):null;
  if(!mapped){
   const first=text.trimStart().split(/\r?\n/)[0].split('\t');
   if(first.every(cell=>{try{A.number(cell);return false;}catch{return true;}}))
    throw Error('Intestazioni non riconosciute. Verifica la prova o copia solo i valori nell’ordine della tabella.');
  }
  const rows=mapped?.rows||A.clipboard(text,indexes.length);
  if(row+rows.length>(section.fields?section.fields.length:5000))throw Error('Il blocco contiene troppe righe per questa sezione.');
  if(rows.some(cells=>cells.some(value=>value.length>48)))throw Error('Ogni cella ammette fino a 48 caratteri.');
  const defs=A.columns(section,state.mode);
  const columns=[...defs,...A.rangeColumns(section,state.mode),...A.auxiliaryColumns(section,state.mode)];
  const fields=[];
  const preview=document.createElement('dialog');
  preview.dataset.pastePreview='';preview.className='workbench-dialog paste-preview';
  preview.setAttribute('aria-labelledby','pasteTitle');
  add(preview,'h2','Verifica le misure').id='pasteTitle';
  const overlap=state.rows.slice(row,row+rows.length).some(r=>r.some(v=>v.trim()));
  add(preview,'p',rows.length+' righe dalla riga '+(row+1)+'. '+(mapped?'Controlla le unità di origine e la prima riga.':'Colonne in ordine di selezione. Verifica le unità.')+
   (overlap?(mapped?' Le righe interessate saranno sostituite, inclusi i dettagli.':' Le celle interessate saranno sostituite.'):''));
  const grid=add(preview,'div');grid.className='paste-grid';
  const width=Math.max(...rows.map(r=>r.length));
  for(let i=0;i<(section.fields?rows.length:1);i++)for(let j=0;j<width;j++){
   const source=mapped?.sources[j];
   if(mapped&&!source)continue;
   const dest=mapped?j:indexes[j],index=section.fields?row+i:dest;
   const def=columns[index],aux=section.kind==='charge'&&dest>=6;
   const target=section.fields&&dest!==0?'V':aux?(dest===6?'µs':'Hz'):state.units[index]||'';
   const choices=aux?(dest===6?['s','ms','µs','ns']:['Hz','kHz','MHz']):def.units||[];
   const unit=choices.length?A.pasteUnit(source,choices,target):target;
   const label=section.logicInputs&&dest!==0?(dest===1?'A':'B')+' impostato':def.label;
   const line=add(grid,'div'),origin=add(line,'label',(source?.name||'Col. '+(j+1))+' → '+label);
   let select;
   if(choices.length>1&&target&&!(section.fields&&dest!==0)&&!(section.kind==='bode'&&state.mode==='gain'&&dest===1)){
    select=add(origin,'select',...choices.map(u=>option(u,u)));
    select.value=unit;select.setAttribute('aria-label','Unità di origine · '+label);
   }
   fields.push({i,j,dest,select,unit,target,output:add(line,'output')});
  }
  if(mapped?.sources.some(source=>source?.inferred&&!source.unit))
   add(preview,'p','Unità di uscita stimata dal guadagno in dB. Controllala prima di confermare.');
  const original=add(preview,'details');add(original,'summary','Testo originale');add(original,'pre',text);
  const warning=add(preview,'p');warning.setAttribute('role','status');
  const actions=add(preview,'div');actions.className='flow-actions';
  const cancel=add(actions,'button','Annulla'),confirm=add(actions,'button','Conferma e incolla');
  confirm.dataset.confirmPaste='';confirm.className='button primary';
  function converted(){
   const changes=[];
   for(const field of fields){
    const {i,j,dest,select,unit,target,output}=field;
    const from=select?.value||unit;
    for(let n=i;n<(section.fields?i+1:rows.length);n++){
     if(rows[n][j]===undefined)continue;
     const raw=rows[n][j],value=A.convertCell(raw,from,target);
     if(n===i){
      const formatted=value&&from!==target?Number(value).toLocaleString('it-IT',{maximumSignificantDigits:8}):value;
      output.textContent=(raw||'—')+(from?' '+from:'')+(from!==target&&value?' → '+formatted+' '+target:'');
     }
     changes.push({line:row+n,dest,value});
    }
   }
   return changes;
  }
  function review(){
   try{
    const changes=converted();
    warning.textContent='';confirm.disabled=false;
    if(section.kind==='charge'&&mapped){
     const previewState=structuredClone(state);previewState.rows=[];
     for(const {line,dest,value} of changes){
      const r=previewState.rows[line-row]??=Array(8).fill('');r[dest]=value;
     }
     const issues=A.chargeChecks(section,previewState);
     if(issues.length)warning.textContent='Q differisce di oltre il 2% da |Vin| × T / Rin. Verifica le righe '+issues.map(i=>row+i+1).join(', ')+'. Il valore incollato verrà conservato.';
    }
    return changes;
   }catch(error){warning.textContent=error.message;confirm.disabled=true;return null;}
  }
  preview.addEventListener('change',review);
  cancel.addEventListener('click',()=>preview.close());
  confirm.addEventListener('click',()=>{
   const edits=review();if(!edits)return;
   if(mapped){
    if(mapped.ranges)state.showRanges=true;
    for(let i=0;i<rows.length;i++)if(state.rows[row+i])state.rows[row+i]=[];
   }
   for(const {line,dest,value} of edits)write(line,dest,value);
   state.lastPaste=text;preview.close();render();focus(row,col);change();
  });
  preview.addEventListener('close',()=>preview.remove(),{once:true});
  review();document.body.append(preview);preview.showModal();
 }
 dialog.addEventListener('paste',event=>{
  const el=event.target,row=Number(el.dataset.row),col=Number(el.dataset.col);
  const text=event.clipboardData?.getData('text/plain');
  if(!(col>=0)||!text||!/\t|\r|\n/.test(text))return;
  event.preventDefault();
  try{
   const source=el.closest('[data-capture-extra-table]')?extraColumns().filter(c=>c.detail!=='sigma'||state.uncertainty!=='auto'):visibleColumns();
   const indexes=section.logicInputs?[1,2,0].slice([1,2,0].indexOf(col)):
    section.fields?[0]:source.slice(source.findIndex(c=>c.index===col)).map(c=>c.index);
   previewPaste(row,col,text,indexes);
  }catch(error){say(error.message,true);}
 });
 function appendRow(){
  if(state.rows.length>=5000)return;
  const count=Math.max(6,state.rows.length+1);
  while(state.rows.length<count)state.rows.push([]);
  page=Math.floor(count/pageSize);render();focus(count,0);
 }
 $('rows').addEventListener('click',appendRow);
 dialog.addEventListener('keydown',event=>{
  if(event.key!=='Enter'||event.target.dataset.col===undefined||section.fields)return;
  event.preventDefault();
  const row=Number(event.target.dataset.row)+1,col=Number(event.target.dataset.col);
  if(row>=5000)return;
  while(state.rows.length<row)state.rows.push([]);
  page=Math.floor(row/pageSize);render();focus(row,col);
 });
 $('prev').addEventListener('click',()=>{page--;render();});
 $('next').addEventListener('click',()=>{page++;render();});
 $('meter-add').addEventListener('click',()=>{
  state.meters=[...(state.meters||[]),['','','','','','','']];renderMeters();change();
  $('meter-list').lastElementChild?.querySelector('input')?.focus();
 });
 $('clear').addEventListener('click',()=>{
  if(!window.confirm('Svuotare le letture di questa serie?'))return;
  state.rows=[];delete state.lastPaste;delete state.legacyGate;dirty=true;save();render();
 });
 $('setup').addEventListener('input',event=>{
  const index=Number(event.target.dataset.setupIndex);
  if(!Number.isInteger(index))return;
  while(state.inputs.length<=index)state.inputs.push('');
  state.inputs[index]=event.target.value;
  if(section.kind==='bode'&&state.mode==='amplitudes'){
   for(const cell of table.querySelectorAll('input[data-col="1"]'))cell.placeholder=state.inputs[0].trim()?'Da sopra':'';
   updateSigmaPreview();
  }
  change();
 });
 const close=()=>{if(save()){leaveFullscreen();dialog.close();}};
 const fullButton=$('fullscreen');
 const full=()=>dialog.classList.contains('capture-fullscreen');
 function setFullscreen(active){
  dialog.classList.toggle('capture-fullscreen',active);
  fullButton.textContent=active?'Esci da schermo intero':'Schermo intero';
  fullButton.setAttribute('aria-pressed',String(active));
 }
 function leaveFullscreen(){
  setFullscreen(false);
  if(ownsFullscreen&&document.fullscreenElement===document.documentElement)document.exitFullscreen?.()?.catch(()=>{});
  ownsFullscreen=false;
 }
 fullButton.addEventListener('click',async()=>{
  if(full()){leaveFullscreen();return;}
  setFullscreen(true);
  if(document.fullscreenElement||!document.documentElement.requestFullscreen)return;
  try{
   await document.documentElement.requestFullscreen();
   ownsFullscreen=document.fullscreenElement===document.documentElement;
   if(!dialog.open||!full())leaveFullscreen();
  }catch{ /* The dialog still fills the viewport where native fullscreen is unavailable. */ }
 });
 document.addEventListener('fullscreenchange',()=>{
  if(ownsFullscreen&&document.fullscreenElement!==document.documentElement)leaveFullscreen();
 });
 $('close').addEventListener('click',close);
 dialog.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  if(!guidePanel.hidden){
   event.preventDefault();event.stopPropagation();closeGuide(true);return;
  }
  if(full()){
   event.preventDefault();event.stopPropagation();leaveFullscreen();fullButton.focus();
  }
 });
 dialog.addEventListener('cancel',event=>{
  event.preventDefault();
  if(full()){leaveFullscreen();fullButton.focus();}
  else close();
 });
 dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  closeGuide();leaveFullscreen();clearTimeout(timer);clearTimeout(checkTimer);
  if(!openingAnalysis)(opener.isConnected&&!opener.closest('[hidden]')?opener:launch).focus({preventScroll:true});
 });
 $('analyse').addEventListener('click',()=>{
  if(!save())return;
  if(lab.document().experiment!==entry.id&&!lab.selectExperience(entry.id)){
   say('Controlla i parametri del circuito attivo prima di cambiare esperienza.',true);return;
  }
  const record=currentRecord()?A.recordId(entry.id,section):undefined;
  openingAnalysis=true;leaveFullscreen();dialog.close();window.MeasurementComparison.open({record,review:true});
 });
})();
