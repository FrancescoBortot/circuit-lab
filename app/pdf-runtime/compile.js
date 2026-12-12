import {SiglumCompiler,resolveRuntime} from './vendor/engine.js';

const origin=location.origin;
const reply=(data,transfer=[])=>parent.postMessage(data,origin,transfer);

async function compile(event){
  if(event.source!==parent||event.origin!==origin||event.data?.type!=='latex-compile')return;
  window.removeEventListener('message',compile);
  let compiler;
  try{
    const runtime=await resolveRuntime();
    compiler=new SiglumCompiler({...runtime,workerUrl:new URL('vendor/worker.js',import.meta.url).href,
      enableCtan:false,enableDocCache:false});
    await compiler.init();
    const result=await compiler.compile(event.data.source,{engine:'pdflatex',additionalFiles:event.data.files});
    if(!result.success||!result.pdf?.length){
      console.warn('Circuit Lab LaTeX',result.error);
      reply({type:'latex-error',message:'La compilazione LaTeX non è riuscita. Riprova.'});
      return;
    }
    const pdf=Uint8Array.from(result.pdf);
    reply({type:'latex-pdf',pdf},[pdf.buffer]);
  }catch(error){
    console.warn('Circuit Lab LaTeX',error.message);
    reply({type:'latex-error',message:'Impossibile caricare il compilatore LaTeX. Verifica la connessione e riprova.'});
  }finally{compiler?.unload();}
}

if(window!==parent){
  window.addEventListener('message',compile);
  reply({type:'latex-ready'});
}
