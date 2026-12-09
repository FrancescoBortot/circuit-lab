(() => {
 'use strict';const T=window.StudentTools,L=window.LabModel,bar=document.createElement('div');bar.className='student-selection';bar.hidden=true;const action=document.createElement('button');action.type='button';bar.append(action);let selected=null,key='';
 const context=()=>{const doc=window.StudentUI.current();return{doc,free:doc.mode==='free',type:doc.mode==='free'?'free':L.CATALOG.find(c=>c.id===doc.experiment).type,key:doc.mode==='free'?'free':doc.experiment};};
 function notify(id){const c=context();selected=id?T.canonicalId(c.type,id):null;key=c.key;update(false);}
 function update(sync=true){const c=context(),board=window.BreadboardWorkbench.isActive();let actual;if(sync===false)actual=selected;else if(board)actual=window.BreadboardWorkbench.selectedPart?.();else if(c.free)actual=window.circuitEditor.selection?.kind==='component'?window.circuitEditor.selection.id:null;else actual=window.GuidedLab.selectedComponent?.();if(actual!==undefined){selected=actual?T.canonicalId(c.type,actual):null;key=c.key;}else if(key!==c.key)selected=null;const host=document.querySelector(board?'.bb-toolbar .bb-options':c.free?'#freeWorkspace .free-tools .free-tool-group:last-child':'#appLayout .schematic-tools');
   bar.hidden=!selected||!host;
   action.textContent=board?'Mostra nello schema':'Mostra in Breadboard';
   if(host&&bar.parentElement!==host)host.append(bar);
   document.dispatchEvent(new Event('student-selection-updated'));
 }
 function find(board){if(!selected)return;const c=context(),id=selected;if(c.free?!window.circuitEditor.readFields(false):window.GuidedLab.snapshot()===null)return;if(board){window.BreadboardWorkbench.setMode(true);if(!window.BreadboardWorkbench.isActive()||!window.BreadboardWorkbench.selectPart(id))return;const el=[...document.querySelectorAll('.bb-board [data-bb-part]')].find(el=>el.dataset.bbPart===id);el?.scrollIntoView({block:'nearest',inline:'nearest'});el?.focus({preventScroll:true});}else{window.BreadboardWorkbench.setMode(false);if(window.BreadboardWorkbench.isActive())return;if(c.free){window.circuitEditor.setWorkspaceView('circuit');window.circuitEditor.select('component',id);}else{window.GuidedLab.setWorkspaceView('circuit');window.GuidedLab.selectComponent(T.schematicId(c.type,id));}const el=[...document.querySelectorAll(c.free?'#freeCanvas [data-part]':'#schematic [data-component],#realSchematic [data-part]')].find(el=>(el.dataset.part||el.dataset.component)===T.schematicId(c.type,id)||el.dataset.part===id);el?.focus({preventScroll:true});el?.scrollIntoView({block:'nearest',inline:'nearest'});}}
 action.addEventListener('click',()=>find(!window.BreadboardWorkbench.isActive()));
 window.StudentSelection={notify,find};
 document.addEventListener('student-context-updated',update);update();
})();
