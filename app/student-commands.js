(() => {
 'use strict';
 const launcher=document.getElementById('studioSearch');
 const dialog=document.createElement('dialog');
 dialog.className='workspace-search-dialog';
 dialog.setAttribute('aria-labelledby','studioSearchTitle');
 dialog.innerHTML=`<div class="dialog-heading"><h2 id="studioSearchTitle">Ricerca rapida</h2><button type="button" class="icon-button" aria-label="Chiudi ricerca">×</button></div>
  <label class="sr-only" for="studioSearchInput">Cerca un comando o un’esperienza</label>
  <input id="studioSearchInput" type="search" placeholder="Bode, CSV, puntali…" autocomplete="off">
  <div class="workspace-search-results"></div><p data-search-empty role="status" hidden>Nessun risultato.</p>`;
 document.body.append(dialog);
 const input=dialog.querySelector('input'),results=dialog.querySelector('.workspace-search-results');
 let commands=[];
 const byId=id=>document.getElementById(id);
 function availableCommands(){
  const editor=window.circuitEditor,free=editor.active,lab=window.GuidedLab;
  const host=byId(free?'freeWorkspace':'appLayout'),items=[];
  const add=(name,action,terms='',group='Comandi')=>items.push({name,action,terms,group});
  const button=(name,target,terms)=>{if(target&&!target.disabled)add(name,()=>target.click(),terms);};
  add('Confronta misure raccolte in laboratorio',()=>window.MeasurementComparison.open(),'csv importa dati modello residui fit tabella');
  if(window.MeasurementGuideUI.available())add('Dove mettere i puntali',()=>window.MeasurementGuideUI.open(),'sonde collegamenti misura');
  add('Note dell’esperienza',()=>window.StudentNotebook.open(),'quaderno appunti osservazioni');
  add('Parametri del circuito',()=>document.querySelector('[data-studio-settings]').click(),'componenti resistenza condensatore valori');
  add('Generatore e sonde',()=>document.querySelector('.student-more-tools [data-open-bench]').click(),'banco montaggio strumenti');
  add('Confronto A/B tra simulazioni',()=>window.LabWorkflow.comparison(),'curve affiancate sovrapposte riferimento');
  button('Scarica dati CSV',byId(free?'freeCSV':'exportCSV'),'esporta grafico dati');
  button('Scarica schema LaTeX',byId(free?'downloadFreeSchematicLatex':'downloadSchematicLatex'),'latex overleaf circuitikz');
  button('Apri un file',byId('openProject'),'importa json zip progetto');
  add('Archivio ed esportazioni',()=>window.ProjectPanel.show(),'salva progetto sessione');
  const selector=free?'[data-free-analysis]':'[data-analysis]';
  for(const node of host.querySelectorAll(selector)){
   if(!node.hidden&&!node.disabled)add(node.textContent.trim(),()=>node.click(),'grafico simulazione analisi','Analisi');
  }
  for(const entry of window.LabModel.CATALOG){
   add(entry.name,()=>{
    if(editor.active){editor.back();if(editor.active)return;}
    document.querySelector(`[data-experiment="${entry.id}"]`)?.click();
   },'giornata '+entry.day+' esperienza '+entry.step,'Esperienze');
  }
  return items;
 }
 function render(){
  const query=input.value.trim(),matches=commands.filter(item=>window.StudentTools.matchesQuery(item.name+' '+item.terms,query));
  if(query){
   const wanted=query.toLocaleLowerCase('it-IT');
   const rank=item=>{
    const title=item.name.toLocaleLowerCase('it-IT');
    return title===wanted?0:title.startsWith(wanted)?1:window.StudentTools.matchesQuery(title,query)?2:3;
   };
   matches.sort((a,b)=>rank(a)-rank(b));
  }
  matches.splice(query?30:8);
  results.replaceChildren();
  for(const group of new Set(matches.map(item=>item.group))){
   const section=document.createElement('section'),heading=document.createElement('h3');heading.textContent=group;section.append(heading);
   for(const item of matches.filter(item=>item.group===group)){
    const button=document.createElement('button');button.type='button';button.textContent=item.name;
    button.onclick=()=>{dialog.close();try{item.action();}catch(error){window.circuitEditor.note(error.message,true);}};
    section.append(button);
   }
   results.append(section);
  }
  dialog.querySelector('[data-search-empty]').hidden=matches.length>0;
 }
 function open(){
  if(dialog.open||document.querySelector('dialog[open]:not(.student-tool)')||document.fullscreenElement)return;
  commands=availableCommands();input.value='';render();dialog.showModal();input.focus();
 }
 launcher.addEventListener('click',open);
 dialog.querySelector('.dialog-heading button').addEventListener('click',()=>dialog.close());
 input.addEventListener('input',render);
 dialog.addEventListener('keydown',event=>{
  const buttons=[...results.querySelectorAll('button')],index=buttons.indexOf(document.activeElement);
  if(event.key==='Enter'&&event.target===input&&buttons.length){event.preventDefault();buttons[0].click();}
  if(['ArrowDown','ArrowUp'].includes(event.key)&&buttons.length){
   event.preventDefault();
   const next=event.key==='ArrowDown'?buttons[(index+1)%buttons.length]:index<=0?input:buttons[index-1];next.focus();
  }
 });
 document.addEventListener('keydown',event=>{
  if(!(event.metaKey||event.ctrlKey)||event.altKey||event.shiftKey||event.key.toLowerCase()!=='k')return;
  if(document.querySelector('dialog[open]:not(.student-tool)')&&!dialog.open)return;
  event.preventDefault();if(dialog.open)input.focus();else open();
 });
})();
