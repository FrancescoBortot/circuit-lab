/* Inspect, copy or download editable source without leaving the current workspace. */
(() => {
 'use strict';
 function open(title,formats,stem){
  const opener=document.activeElement,dialog=document.createElement('dialog');
  dialog.className='workbench-dialog source-dialog';dialog.setAttribute('aria-labelledby','sourceTitle');
  dialog.innerHTML='<header class="dialog-heading"><h2 id="sourceTitle"></h2><button type="button" aria-label="Chiudi codice">×</button></header>'+
   '<label>Formato <select></select></label><p class="source-description"></p><textarea readonly wrap="off" aria-label="Codice sorgente"></textarea>'+
   '<footer><button type="button" data-source-copy>Copia codice</button><button type="button" data-source-save>Scarica codice</button>'+
   '<p role="status" class="source-status"></p></footer>';
  const $=selector=>dialog.querySelector(selector);
  $('h2').textContent=title;
  const select=$('select'),editor=$('textarea'),status=$('.source-status'),download=$('[data-source-save]'),copy=$('[data-source-copy]');
  formats.forEach((format,i)=>{
   const option=document.createElement('option');option.value=String(i);option.textContent=format.label;select.append(option);
  });
  select.value='0';
  const cache=new Map();
  function show(){
   const i=Number(select.value),format=formats[i];
   $('.source-description').textContent=format.description;
   status.textContent='';
   try{
    if(!cache.has(i))cache.set(i,format.source());
    editor.value=cache.get(i);download.disabled=copy.disabled=false;
   }catch(error){editor.value='';status.textContent=error.message;download.disabled=copy.disabled=true;}
  }
  select.addEventListener('change',show);
  copy.addEventListener('click',async()=>{
   try{await navigator.clipboard.writeText(editor.value);status.textContent='Codice copiato.';}
   catch{editor.focus();editor.select();status.textContent='Codice selezionato. Premi Ctrl+C o ⌘C.';}
  });
  download.addEventListener('click',()=>{
   const format=formats[Number(select.value)];
   window.circuitEditor.download(editor.value,format.mime,stem+format.extension);
  });
  $('.dialog-heading button').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});});
  document.body.append(dialog);show();dialog.showModal();select.focus();
 }
 window.SourceDialog={open};
})();
