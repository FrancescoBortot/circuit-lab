(() => {
 'use strict';const chrome=[document.querySelector('.topbar'),document.querySelector('.student-error-bar')].filter(Boolean);let frame;
 function measure(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const height=chrome.reduce((n,el)=>n+el.getBoundingClientRect().height,0);document.documentElement.style.setProperty('--student-chrome-height',Math.ceil(height)+'px');document.documentElement.style.setProperty('--student-header',Math.ceil(chrome[0].getBoundingClientRect().height)+'px');});}const observer=new ResizeObserver(measure);chrome.forEach(el=>observer.observe(el));measure();
 const library=document.getElementById('studioLibrary'),catalog=document.getElementById('guidedCatalog'),input=document.getElementById('guidedCatalogSearch'),list=document.getElementById('circuitList');
 const palette=document.querySelector('.free-library'),empty=catalog.querySelector('.studio-catalog-empty');
 palette.id='freeLibrary';
 const compact=matchMedia('(max-width:760px)');
 let paletteOpen=!compact.matches;
 function syncLibrary(){
  const free=window.circuitEditor.active;
  library.querySelector('span').textContent=free?'Componenti':'Esperienze';
  library.setAttribute('aria-controls',free?palette.id:catalog.id);
  library.setAttribute('aria-expanded',String(free?paletteOpen:!catalog.hidden));
  palette.hidden=!paletteOpen;
  document.body.classList.toggle('student-library-collapsed',!paletteOpen);
 }
 function closeCatalog(restoreFocus=false){
  if(catalog.hidden)return;
  catalog.hidden=true;
  catalog.querySelector('[data-logbook-menu]').open=false;
  syncLibrary();
  if(restoreFocus)library.focus({preventScroll:true});
 }
 library.addEventListener('click',event=>{
  if(window.circuitEditor.active){paletteOpen=!paletteOpen;syncLibrary();return;}
  if(!catalog.hidden){closeCatalog(true);return;}
  catalog.hidden=false;syncLibrary();
  if(event.detail===0||!compact.matches)input.focus({preventScroll:true});
 });
 catalog.querySelector('[data-close-catalog]').addEventListener('click',()=>closeCatalog(true));
 document.addEventListener('guided-experience-selected',()=>closeCatalog(true));
 document.addEventListener('circuit-lab-mode',()=>{closeCatalog(catalog.contains(document.activeElement));syncLibrary();});
 function outsideCatalog(event){
  if(event.target.closest?.('[data-logbook-dialog][open]'))return;
  if(!catalog.contains(event.target)&&!library.contains(event.target))closeCatalog();
 }
 document.addEventListener('pointerdown',outsideCatalog);
 document.addEventListener('focusin',outsideCatalog);
 function escapeCatalog(event){
  if(event.key!=='Escape'||catalog.hidden)return;
  event.preventDefault();event.stopPropagation();closeCatalog(true);
 }
 catalog.addEventListener('keydown',escapeCatalog);
 library.addEventListener('keydown',escapeCatalog);
 compact.addEventListener?.('change',()=>{paletteOpen=!compact.matches;syncLibrary();});
 syncLibrary();
 document.querySelector('[data-studio-settings]').addEventListener('click',()=>{if(window.BreadboardWorkbench.isActive()){if(!window.BreadboardWorkbench.prepare())return;window.BreadboardWorkbench.setMode(false);if(window.BreadboardWorkbench.isActive())return;}if(window.circuitEditor.active){if(!window.circuitEditor.readFields())return;window.circuitEditor.panel='component';window.circuitEditor.showProperties(true);window.circuitEditor.renderInspector();document.querySelector('.free-inspector')?.scrollIntoView({block:'nearest'});}else{if(window.GuidedLab.focusPanel('components')===false)return;document.getElementById('inspector')?.scrollIntoView({block:'nearest'});}});
 const days=catalog.querySelector('.catalog-days');
 let day='all';
 function filter(){
  let matches=0;
  for(const group of list.querySelectorAll('.library-group')){
   const groupDay=group.dataset.catalogGroup;
   const inDay=day==='all'||day==='extra'&&groupDay.startsWith('extra')||day===groupDay;
   let count=0;const heading=group.querySelector('h2')?.textContent||'';
   for(const button of group.querySelectorAll('[data-experiment]')){
    button.hidden=!inDay||!window.StudentTools.matchesQuery(
     heading+' '+(groupDay.startsWith('extra')?'':'Giornata '+groupDay)+' '+button.textContent,input.value);
    if(!button.hidden)count++;
   }
   group.hidden=count===0;matches+=count;
  }
  empty.hidden=matches!==0;
 }
 days.addEventListener('click',event=>{
  const button=event.target.closest('[data-catalog-day]');
  if(!button)return;
  day=button.dataset.catalogDay;
  for(const choice of days.children)choice.setAttribute('aria-pressed',String(choice===button));
  list.scrollTop=0;filter();
 });
 input.addEventListener('input',()=>{list.scrollTop=0;filter();});
 new MutationObserver(filter).observe(list,{childList:true});filter();
 function help(){const d=document.createElement('dialog');d.className='workbench-dialog student-help';d.innerHTML='<div class="dialog-heading"><h2>Comincia questa esperienza</h2><button data-close>Chiudi ×</button></div><p></p><ol><li>Scegli una prova o controlla i componenti del tuo banco.</li><li>Prevedi che cosa cambia modificando una grandezza.</li><li>Esegui, leggi i risultati e annota ciò che osservi.</li></ol><div class="flow-actions"><button data-preset>Vai alle prove</button><button data-edit>Trova un componente da modificare</button><button data-run>Vai alla simulazione</button><button data-notebook>Apri il quaderno</button></div><p>Puoi saltare questa guida e tornare quando vuoi. Il software non verifica automaticamente i collegamenti del banco reale.</p>';const refreshHelp=()=>{const current=window.StudentUI.current(),type=current.mode==='free'?'free':window.LabModel.CATALOG.find(c=>c.id===current.experiment).type,lesson=window.StudentTools.lesson(type);d.querySelector('p').textContent=lesson.goal+' '+lesson.measure;};refreshHelp();document.addEventListener('student-context-updated',refreshHelp);d.addEventListener('click',e=>{const doc=window.StudentUI.current(),free=doc.mode==='free';if(e.target.closest('[data-close]'))d.close();if(e.target.closest('[data-preset]')){d.close();const board=window.BreadboardWorkbench.isActive();if(!board&&!free)window.GuidedLab.showTrials();else{const target=document.querySelector(board?'[data-bb-preset]':'#freeExample');target?.focus();target?.scrollIntoView({block:'nearest'});}}if(e.target.closest('[data-edit]')){d.close();if(!window.LabWorkflow.go(0))return;const model=free?doc:window.LabModel.circuit(doc),c=model.components.find(c=>['R','C','U'].includes(c.type));if(c){window.StudentSelection.notify(c.id);window.StudentSelection.find(window.BreadboardWorkbench.isActive());}}if(e.target.closest('[data-run]')){d.close();window.LabWorkflow.go(1);}if(e.target.closest('[data-notebook]')){d.close();window.StudentNotebook.open();}});document.body.append(d);d.addEventListener('close',()=>{document.removeEventListener('student-context-updated',refreshHelp);d.remove();});(window.StudentDock.open(d)||d.showModal());}
 const button=document.createElement('button');
 button.textContent='Aiuto contestuale';
 button.addEventListener('click',help);
 document.querySelector('[data-tool-view]').append(button);
 window.StudentHelp={open:help};
 const freePicker=document.createElement('label');freePicker.className='student-component-picker';freePicker.textContent='Componente da modificare';const picker=document.createElement('select');picker.setAttribute('aria-label','Componente da modificare');freePicker.append(picker);document.querySelector('.free-inspector-heading').after(freePicker);
 function refreshPicker(){const doc=window.circuitEditor.doc,selected=window.circuitEditor.selection?.id||'';picker.replaceChildren();const first=document.createElement('option');first.value='';first.textContent='Scegli dall’elenco…';picker.append(first);for(const c of doc.components){const o=document.createElement('option');o.value=c.id;o.textContent=c.id+' · '+({R:'Resistenza',C:'Condensatore',L:'Induttore',U:'Operazionale',V:'Generatore di tensione',I:'Generatore di corrente',G:'Massa'}[c.type]||c.type);picker.append(o);}picker.value=selected;}
 picker.addEventListener('change',()=>{const chosen=picker.value;if(chosen)window.circuitEditor.select('component',chosen);refreshPicker();});document.addEventListener('student-context-updated',refreshPicker);refreshPicker();

})();
