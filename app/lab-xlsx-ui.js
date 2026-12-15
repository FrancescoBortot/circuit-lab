/* Export the chosen experience or day without navigating away from the workbench. */
(() => {
  'use strict';
  const menu=document.querySelector('[data-logbook-menu]');
  const trigger=menu.querySelector('summary');
  const current=menu.querySelector('[data-logbook-row="experiment"]');
  const day=menu.querySelector('[data-logbook-row="day"]');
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
    day.hidden=Boolean(entry.group);
    for(const [row,label] of [[current,entry.name],[day,'Intera giornata · Giornata '+entry.day]]){
      row.querySelector('[data-logbook-label]').textContent=label;
      for(const button of row.querySelectorAll('button')){
        const name='Scarica '+button.textContent.trim()+' · '+label;
        button.setAttribute('aria-label',name);
        button.title=name;
      }
    }
  });
  const shortcut=document.getElementById('downloadNotebook');
  shortcut.addEventListener('click',()=>{
    if(window.circuitEditor?.active)return;
    shortcut.closest('details').open=false;
    if(document.getElementById('guidedCatalog').hidden)document.getElementById('studioLibrary').click();
    if(!menu.open)trigger.click();
    current.querySelector('button').focus();
  });
  document.addEventListener('circuit-lab-mode',()=>{shortcut.hidden=Boolean(window.circuitEditor?.active);});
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
  async function schema(svg){
    const w=Number(svg.getAttribute('width')),h=Number(svg.getAttribute('height'));
    const scale=Math.min(520/w,221/h);
    const width=Math.round(w*scale),height=Math.round(h*scale);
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
      const pictures=contexts.map(context=>[context.entry.id,window.GuidedLab.schematicForExport(context.doc)]);
      const images=Object.fromEntries(await Promise.all(pictures.map(async ([id,svg])=>[id,await schema(svg)])));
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
    if(!button)return;
    const {logbookScope,logbookFormat}=button.dataset;
    if(logbookFormat==='excel')download(logbookScope);
    else if(window.LabPdfUi){
      close();
      window.LabPdfUi.open(logbookScope,trigger);
    }
  });
})();
