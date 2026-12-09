/* One printable, standalone view of the current comparison. */
(() => {
 'use strict';
 function open({title,conditions,facts,graph,table,notes,model}){
  const opener=document.activeElement,dialog=document.createElement('dialog');
  const existing=document.querySelector('.comparison-print[open]');if(existing)return;
  dialog.className='workbench-dialog comparison-print';dialog.setAttribute('aria-label','Relazione A4');
  dialog.innerHTML='<header class="dialog-heading"><h2>Relazione A4</h2><button type="button" data-print-download>Scarica HTML</button>'+
   '<button type="button" data-print-now>Stampa / Salva PDF</button><button type="button" data-print-close aria-label="Chiudi relazione">×</button></header>';
  const content=document.createElement('article');content.className='comparison-print-document';
  function text(tag,value,target=content){
   if(!value)return;const node=document.createElement(tag);node.textContent=value;target.append(node);
  }
  text('h1',title);
  text('p',conditions);
  text('p',facts);
  const figure=document.createElement('figure');figure.append(graph);content.append(figure);
  if(notes.length){
   text('h2','Fit e confronto');const list=document.createElement('ul');
   for(const note of notes)text('li',note,list);content.append(list);
  }
  const {spec,options}=table;
  text('h2',options.title||'Misure e risultati');text('p',options.subtitle);
  content.append(window.ComparisonTable.printTable(spec,options));
  text('p',window.ComparisonTable.thresholdNote(options));text('p',options.note);
  if(model){
   const details=document.createElement('details');text('summary','Configurazione all’importazione',details);
   try{text('pre',JSON.stringify(JSON.parse(model),null,2),details);}catch{text('pre',model,details);}
   content.append(details);
  }
  dialog.append(content);
  dialog.querySelector('[data-print-download]').addEventListener('click',()=>{
   const documentTitle=window.LabFiles.esc(title);
   const css='@page{size:A4;margin:13mm}body{max-width:184mm;margin:20px auto;color:#222;font:11pt system-ui,sans-serif}figure{margin:0;break-inside:avoid}svg{display:block;width:100%;height:auto;max-height:180mm}table{width:100%;border-collapse:collapse;font-size:9pt}thead{display:table-header-group}tr{break-inside:avoid}th,td{border-bottom:1px solid #cbd4df;padding:4px;text-align:right;overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere}.report-outlier{background:#fae6c6;color:#642f0a;font-weight:700}@media print{body{margin:0}details{display:none}}';
   window.circuitEditor.download('<!doctype html><html lang="it"><meta charset="utf-8"><title>'+documentTitle+'</title><style>'+css+'</style><body>'+content.outerHTML+'</body></html>','text/html;charset=utf-8','relazione-confronto-A4.html');
  });
  const cleanPrint=()=>document.body.classList.remove('printing-comparison-report');
  dialog.querySelector('[data-print-now]').addEventListener('click',()=>{
   document.body.classList.add('printing-comparison-report');window.print();
  });
  dialog.querySelector('[data-print-close]').addEventListener('click',()=>dialog.close());
  window.addEventListener('afterprint',cleanPrint);
  dialog.addEventListener('close',()=>{window.removeEventListener('afterprint',cleanPrint);cleanPrint();dialog.remove();window.StudentDock.returnFocus(opener);});
  document.body.append(dialog);dialog.showModal();
 }
 window.ComparisonPrint={open};
})();
