/* Export the chosen experience or day without navigating away from the workbench. */
(() => {
  'use strict';
  const menu=document.querySelector('[data-logbook-menu]');
  const trigger=menu.querySelector('summary');
  const current=menu.querySelector('[data-logbook-scope="experiment"]');
  const day=menu.querySelector('[data-logbook-scope="day"]');
  let preparing=false;
  const entryFor=doc=>window.LabModel.CATALOG.find(entry=>entry.id===doc.experiment);
  function close(restoreFocus=false){
    if(!menu.open)return;
    menu.open=false;
    if(restoreFocus)trigger.focus({preventScroll:true});
  }
  trigger.addEventListener('click',()=>{
    if(menu.open)return;
    const entry=entryFor(window.GuidedLab.document());
    current.textContent=entry.name;
    day.hidden=Boolean(entry.group);
    day.textContent=day.hidden?'':'Intera giornata · Giornata '+entry.day;
  });
  menu.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!menu.open)return;
    event.preventDefault();
    event.stopPropagation();
    close(true);
  });
  function closeOutside(event){
    if(!menu.contains(event.target))close();
  }
  document.addEventListener('pointerdown',closeOutside);
  document.addEventListener('focusin',closeOutside);
  async function schema(doc){
    const markup=window.LabFiles.schematic(doc,{compact:true});
    const svg=new DOMParser().parseFromString(markup,'image/svg+xml').documentElement;
    const [, ,w,h]=svg.getAttribute('viewBox').split(' ').map(Number);
    const scale=Math.min(520/w,221/h);
    const width=Math.round(w*scale),height=Math.round(h*scale);
    svg.setAttribute('width',width);
    svg.setAttribute('height',height);
    const blob=await window.PlotExport.png(svg);
    return {width,height,bytes:new Uint8Array(await blob.arrayBuffer())};
  }
  async function download(scope){
    close(true);
    if(preparing)return;
    const editor=window.circuitEditor,excel=window.LabXlsx;
    preparing=true;
    menu.setAttribute('aria-busy','true');
    try{
      const doc=window.GuidedLab.document(),entry=entryFor(doc);
      const choice=scope==='day'&&!entry.group?{day:entry.day}:{experiment:doc.experiment};
      const contexts=excel.experiences(doc,choice);
      const images={};
      for(const context of contexts)images[context.entry.id]=await schema(context.doc);
      const exportOptions={choice,images};
      const bytes=typeof Worker!=='undefined'&&window.CircuitSolverSource?
        await new window.CircuitTasks().run('logbookXlsx',{doc,exportOptions}):excel.build(doc,exportOptions);
      editor.download(bytes,excel.mime,excel.fileName(choice));
    }catch(error){editor.note('Quaderno Excel: '+error.message,true);}
    finally{
      preparing=false;
      menu.removeAttribute('aria-busy');
    }
  }
  menu.addEventListener('click',event=>{
    const button=event.target.closest('[data-logbook-scope]');
    if(button)download(button.dataset.logbookScope);
  });
})();
