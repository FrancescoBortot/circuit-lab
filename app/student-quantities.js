/* A value undo belongs to its original object and editing context. */
(() => {
 'use strict';
 const T=window.StudentTools,selector='input[data-field],input[data-free-field],input[data-bb-field]',before=new WeakMap();
 const feedback=document.createElement('div');feedback.className='student-quantity-feedback';feedback.hidden=true;
 const message=document.createElement('span');message.setAttribute('role','status');
 const undo=document.createElement('button');undo.type='button';undo.textContent='Annulla';
 const dismiss=document.createElement('button');dismiss.type='button';dismiss.textContent='×';dismiss.setAttribute('aria-label','Chiudi avviso del valore');
 feedback.append(message,undo,dismiss);document.body.append(feedback);let last=null,restoring=false;
 const key=()=>{const e=window.circuitEditor,d=window.StudentUI.current();return d.mode==='free'?'free:'+e.projectEpoch:'guided:'+window.GuidedLab.projectEpoch()+':'+d.experiment;};
 const clear=()=>{feedback.hidden=true;last=null;};
 const get=(object,path)=>path.split('.').reduce((o,k)=>o?.[k],object);
 const same=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<=Math.max(1e-24,Math.abs(b)*1e-11);
 document.addEventListener('focusin',e=>{
  const input=e.target;if(!input.matches(selector))return;
  // Refocusing a rejected draft must not make it the next undo target.
  if(before.has(input)&&input.getAttribute('aria-invalid')==='true')return;
  before.set(input,{value:T.readQuantity(input),context:key(),panel:document.getElementById('inspectorContent').dataset.panel,
   bb:input.matches('[data-bb-field]')?{id:window.BreadboardWorkbench.editOwner(input),key:input.dataset.bbField,context:window.BreadboardWorkbench.contextId()}:null,
   free:input.matches('[data-free-field]')?{id:window.circuitEditor.selection?.id,scope:input.dataset.scope,path:input.dataset.freeField}:null});
 });
 function restore(edit){
  if(edit.context!==key())throw Error('Il progetto è cambiato: questa modifica non è più annullabile qui.');
  if(edit.bb){const q=edit.bb;if(!window.BreadboardWorkbench.restoreQuantity(q.id,q.key,edit.value,q.context))throw Error('Correggi il valore sul banco prima di annullare.');return;}
  if(edit.free){
   const e=window.circuitEditor,q=edit.free;if(!e.readFields(false))throw Error('Correggi il campo evidenziato prima di annullare.');
   const locate=doc=>q.scope==='settings'?doc.settings:q.scope==='wire'?doc.wires.find(w=>w.id===q.id):doc.components.find(c=>c.id===q.id);
   if(!same(get(locate(e.doc),q.path),edit.after))throw Error('Il valore originale è cambiato ancora: usa Annulla nell’editor.');
   const electrical=q.scope==='settings'||(q.scope==='wire'?!['offset','route'].includes(q.path):!['x','y','rotation'].includes(q.path));
   if(!e.change(doc=>{const object=locate(doc),parts=q.path.split('.'),tail=parts.pop();let parent=object;for(const k of parts)parent=parent[k];parent[tail]=edit.value;},true,electrical))throw Error(e.fieldError||'Modifica non accettata.');
   return;
  }
  let target=edit.id?document.getElementById(edit.id):edit.element;
  if(!target?.isConnected&&edit.panel){if(!window.GuidedLab.focusPanel(edit.panel))throw Error('Correggi il campo evidenziato prima di annullare.');target=edit.id?document.getElementById(edit.id):edit.element;}
  if(!target?.isConnected)throw Error('Riapri il pannello con il campo originale per annullare.');
  const unit=target.parentElement.querySelector('select'),scale=unit?Number(unit.value):Number(target.dataset.factor||1);
  target.value=T.displayQuantity(edit.value/scale);target.dispatchEvent(new Event('input',{bubbles:true}));target.dispatchEvent(new Event('change',{bubbles:true}));
 }
 undo.addEventListener('click',()=>{if(!last)return;restoring=true;try{const edit=last;restore(edit);clear();const field=document.getElementById(edit.id)||edit.element;if(field?.isConnected)field.focus({preventScroll:true});}catch(error){message.textContent=error.message;}finally{restoring=false;}});
 dismiss.addEventListener('click',()=>{const field=last&&(document.getElementById(last.id)||last.element);clear();if(field?.isConnected)field.focus({preventScroll:true});});
 // Normalize in capture, then publish feedback only after the field controller
 // has validated this very change. A microtask can run between native listeners.
 const pending=new WeakMap();
 document.addEventListener('change',e=>{
  const input=e.target;if(restoring||!input.matches(selector))return;
  const n=T.readQuantity(input);
  if(!Number.isFinite(n)){clear();return;}
  const select=input.parentElement.querySelector('select'),factor=select?Number(select.value):Number(input.dataset.factor||1),label=select?.selectedOptions?.[0]?.textContent||input.parentElement.querySelector('span')?.textContent||'';
  const prior=before.get(input),value=T.displayQuantity(n/factor);
  const title=input.labels?.[0]?.firstChild?.textContent.trim()||input.getAttribute('aria-label')||'Valore';
  input.value=value;
  const edit={id:input.id,element:input,value:prior?.value,after:n,bb:prior?.bb,free:prior?.free,panel:prior?.panel,context:prior?.context||key()};
  pending.set(e,{edit,text:title+' = '+value+' '+label});
 },true);
 document.addEventListener('change',e=>{
  const change=pending.get(e);if(!change)return;
  const {edit,text}=change,input=edit.element;
  if(edit.context!==key())return;
  const rejected=input.matches('[data-bb-field]')?input.dataset.bbAccepted!=='true':
   input.matches('[data-free-field]')?window.circuitEditor.fieldError:!window.GuidedLab.calculationState().valid;
  if(rejected){clear();return;}
  if(same(edit.value,edit.after))return;
  last=edit;message.textContent=text;undo.hidden=!Number.isFinite(edit.value);feedback.hidden=false;
 });
 document.addEventListener('student-context-updated',()=>{if(last&&last.context!==key())clear();});
 document.addEventListener('circuit-lab-mode',clear);
 document.addEventListener('click',e=>{if(e.target.closest('#openProject,#newCircuit,#freeBlank,[data-experiment]'))clear();},true);
})();
