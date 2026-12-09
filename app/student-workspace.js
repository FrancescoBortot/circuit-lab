/* Student workspace: presentation state is independent from the electrical document. */
(() => {
 'use strict';const M=window.FreeModel,L=window.LabModel,panels=new Map();let queued=false;
 const current=()=>window.circuitEditor?.active?M.clone(window.circuitEditor.doc):window.GuidedLab.document();
 function heading(host){const header=document.createElement('header');header.className='student-context';const label=document.createElement('strong'),detail=document.createElement('span');header.append(label,detail);host.prepend(header);return{header,label,detail};}
 panels.set('#appLayout .workbench',{label:document.getElementById('circuitTitle'),detail:document.getElementById('guidedWorkspaceDetail')});
 const freeCenter=document.querySelector('#freeWorkspace .free-center');if(freeCenter)panels.set('#freeWorkspace .free-center',heading(freeCenter));
 function update(){queued=false;const doc=current(),free=doc.mode==='free',catalog=free?null:L.CATALOG.find(c=>c.id===doc.experiment),phase=document.querySelector('.workbench-flow [data-flow-step][aria-current="true"]')?.textContent||'Circuito';document.body.classList.add('student-workbench');for(const[selector,p]of panels){if(selector.includes('freeWorkspace')!==free)continue;p.label.textContent=free?doc.name:catalog.name;p.detail.textContent=free?'Editor libero':catalog.group==='extra-lessons'?'Extra-lezioni · CD4007UB':(catalog.group==='extra'?'Appendice 1':'Giornata '+catalog.day)+' · esperienza '+catalog.step;}document.dispatchEvent(new CustomEvent('student-context-updated',{detail:{free,phase}}));}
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
