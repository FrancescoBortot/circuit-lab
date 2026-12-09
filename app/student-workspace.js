/* Student workspace: presentation state is independent from the electrical document. */
(() => {
 'use strict';const M=window.FreeModel,L=window.LabModel;let queued=false;
 const current=()=>window.circuitEditor?.active?M.clone(window.circuitEditor.doc):window.GuidedLab.document();
 const title=document.getElementById('circuitTitle'),detail=document.getElementById('guidedWorkspaceDetail');
 const name=document.getElementById('projectName').closest('label'),nameHome=name.parentElement;
 const freeTitle=document.querySelector('.free-document-title');
 function update(){
  queued=false;const doc=current(),free=doc.mode==='free';
  if(free){if(name.parentElement!==freeTitle)freeTitle.append(name);}
  else{
   if(name.parentElement!==nameHome)document.getElementById('studioSearch').before(name);
   const catalog=L.CATALOG.find(c=>c.id===doc.experiment);
   title.textContent=catalog.name;detail.textContent=catalog.group==='extra-lessons'?'Extra-lezioni · CD4007UB':(catalog.group==='extra'?'Appendice 1':'Giornata '+catalog.day)+' · esperienza '+catalog.step;
  }
  document.dispatchEvent(new CustomEvent('student-context-updated',{detail:{free}}));
 }
 const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(update);}};for(const event of ['guided-lab-state','circuit-lab-document','circuit-lab-mode','student-workflow'])document.addEventListener(event,schedule);
 function actionDisclosure(label,accessibleLabel,items){
  const disclosure=document.createElement('details'),summary=document.createElement('summary'),panel=document.createElement('div');
  disclosure.className='action-disclosure';summary.textContent=label;summary.setAttribute('aria-label',accessibleLabel);
  panel.className='action-disclosure-items';panel.append(...items);disclosure.append(summary,panel);
  disclosure.addEventListener('keydown',event=>{
   if(event.key!=='Escape'||!disclosure.open||event.defaultPrevented)return;
   const inner=event.target.closest('details[open]');
   if(inner&&inner!==disclosure){inner.open=false;inner.querySelector('summary')?.focus();}else{
    disclosure.open=false;summary.focus({preventScroll:true});
   }
   event.preventDefault();event.stopPropagation();
  });
  return disclosure;
 }
 document.addEventListener('pointerdown',event=>{
  for(const menu of document.querySelectorAll('.action-disclosure[open]'))if(!menu.contains(event.target))menu.open=false;
 });
 window.StudentUI={current,update,schedule,actionDisclosure};update();
})();
