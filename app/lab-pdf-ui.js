/* PDF is compiled on demand in the same-origin online renderer. */
(() => {
 'use strict';
 const runtime=document.querySelector('meta[name="circuit-lab-pdf"]');
 if(!runtime||!['http:','https:'].includes(location.protocol))return;
 const dialog=document.querySelector('[data-logbook-dialog]');
 const form=dialog.querySelector('form'),submit=form.querySelector('[type=submit]');
 const status=dialog.querySelector('[data-logbook-status]');
 const title=form.elements.namedItem('title'),date=form.elements.namedItem('date');
 const plotStyle=form.elements.namedItem('plotStyle');
 let context,job;
 function update(message='',error=false){
  status.hidden=!message;status.textContent=message;status.toggleAttribute('data-error',error);
 }
 function compile(input,signal){
  return new Promise((resolve,reject)=>{
   const frame=document.createElement('iframe'),origin=location.origin;
   function finish(error,result){
    clearTimeout(deadline);
    window.removeEventListener('message',receive);
    signal.removeEventListener('abort',cancel);
    frame.remove();
    if(error)reject(error);else resolve(result);
   }
   function cancel(){finish(signal.reason);}
   function receive(event){
    if(event.source!==frame.contentWindow||event.origin!==origin)return;
    if(event.data?.type==='latex-ready'){
     frame.contentWindow.postMessage({type:'latex-compile',...input},origin,
      Object.values(input.files).map(bytes=>bytes.buffer));
    }else if(event.data?.type==='latex-error')finish(Error(event.data.message));
    else if(event.data?.type==='latex-pdf'&&event.data.pdf instanceof Uint8Array)finish(null,event.data.pdf);
   }
   const deadline=setTimeout(()=>finish(Error('Compilazione LaTeX scaduta. Riprova.')),120000);
   signal.addEventListener('abort',cancel,{once:true});
   window.addEventListener('message',receive);
   frame.hidden=true;frame.title='Compilatore LaTeX';frame.src=runtime.content;
   document.body.append(frame);
   if(signal.aborted)cancel();
  });
 }
 document.querySelector('[data-logbook-menu] summary').title='Scarica quaderno o relazione';
 for(const button of document.querySelectorAll('[data-logbook-format="pdf"]'))button.hidden=false;
 function reset(restoreFocus){
  const trigger=context?.trigger;
  context=null;
  job?.abort();job=null;
  submit.disabled=false;update();
  if(restoreFocus&&trigger){
   const target=trigger.closest('[hidden]')?document.getElementById('studioLibrary'):trigger;
   target.focus({preventScroll:true});
  }
 }
 function close(){
  dialog.close();
  reset(true);
 }
 dialog.querySelector('[data-logbook-cancel]').addEventListener('click',close);
 dialog.addEventListener('cancel',event=>{
  event.preventDefault();
  close();
 });
 // A native close event may still be queued when the PDF dialog has already reopened.
 dialog.addEventListener('close',()=>{if(!dialog.open&&context)reset(true);});
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!dialog.open||job||!context)return;
  const name=title.value.trim();
  if(!name){update('Inserisci il titolo della relazione.',true);title.focus();return;}
  if(!date.valueAsDate){update('Inserisci una data valida.',true);date.focus();return;}
  if(!navigator.onLine){update('Per compilare il PDF serve una connessione.',true);return;}
  const {doc,choice}=context,dateValue=date.value;
  const controller=job=new AbortController(),signal=controller.signal;
  submit.disabled=true;
  try{
   const input=await window.LabPdfData.prepare(doc,choice,{title:name,date:dateValue,plotStyle:plotStyle.value},experience=>{
    signal.throwIfAborted();update('Preparo '+experience+'…');
   },signal);
   signal.throwIfAborted();
   update('Compilazione LaTeX…');
   const pdf=await compile(input,signal);
   signal.throwIfAborted();
   if(!dialog.open)return;
   window.circuitEditor.download(pdf,'application/pdf',window.LabPdf.fileName(choice,dateValue));
   close();
  }catch(error){
   if(dialog.open&&!signal.aborted)update(error.message,true);
  }finally{
   if(job===controller){job=null;submit.disabled=false;}
  }
 });
 window.LabPdfUi={open(scope,trigger){
  if(dialog.open)return;
  if(context)reset(false);
  const doc=window.GuidedLab.document(),entry=window.LabModel.CATALOG.find(entry=>entry.id===doc.experiment);
  const choice=scope==='day'&&!entry.group?{day:entry.day}:{experiment:doc.experiment};
  context={doc,choice,trigger};
  title.value=choice.day?'Giornata '+choice.day:entry.name;
  const now=new Date(),two=value=>String(value).padStart(2,'0');
  date.value=now.getFullYear()+'-'+two(now.getMonth()+1)+'-'+two(now.getDate());
  dialog.showModal();
 }};
})();
