/* Local workflow UI; snapshots remain historical, never masquerade as live results. */
(() => {
 'use strict';const $=id=>document.getElementById(id),W=window.WorkbenchTools,F=window.LabFiles,esc=F.esc;
 const editor=()=>window.circuitEditor,owner=()=>editor().active?editor():window.GuidedLab;
 const text=()=>{const s=owner().snapshot();if(!s)throw Error('Correggi prima il valore indicato.');return s;};
 const read=(key)=>{const raw=localStorage.getItem('cl-flow-'+key);return raw?JSON.parse(raw):[];},write=(key,value)=>{const s=JSON.stringify(value);if(s.length>12000000)throw Error('Archivio pieno: scarica le copie.');localStorage.setItem('cl-flow-'+key,s);};
 const note=s=>editor().note(s,true);
 let rememberedCurve=null;
 function dialog(title,html){const d=document.createElement('dialog');d.className='workbench-dialog';d.innerHTML='<div class="dialog-heading"><h2>'+esc(title)+'</h2><button class="icon-button" data-flow-close aria-label="Chiudi">×</button></div>'+html+'<p class="flow-status" role="status"></p>';d.addEventListener('click',e=>{if(e.target.closest('[data-flow-close]'))d.close();});d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();return d;}
 function guard(d,fn){return async()=>{try{d.querySelector('.flow-status').textContent='';await fn();}catch(e){d.querySelector('.flow-status').textContent=e.message;}};}
 const nav=document.querySelector('.workbench-flow');
 function go(n){
  if(!Number.isInteger(n)||n<0||n>3)return false;
  if(window.BreadboardWorkbench?.isActive()&&window.BreadboardWorkbench.prepare?.()===false)return false;
  const free=editor().active;if(free?!editor().readFields():window.GuidedLab.snapshot()===null)return false;
  if(n===0){if(!window.BreadboardWorkbench?.isActive()){if(free){editor().setWorkspaceView('circuit');editor().panel='component';editor().showProperties(true);editor().renderInspector();}else{window.GuidedLab.focusPanel('components');window.GuidedLab.setWorkspaceView('circuit');}}}
  else if(n===1){window.BreadboardWorkbench?.setMode(false);if(free){editor().setWorkspaceView('plot');editor().panel='analysis';editor().showProperties(true);editor().renderInspector();}else{window.GuidedLab.focusPanel('analysis');window.GuidedLab.setWorkspaceView('plot');}}
  if(n===1&&(document.documentElement?.clientWidth??1280)<=760){if(free)editor().showProperties(false);else window.GuidedLab.showInspector(false);}
  else if(n===2)measureMenu();else if(n===3){if(window.StudentProjects)window.StudentProjects.open();else window.ProjectPanel.show();}
  document.dispatchEvent(new Event('student-workflow'));return true;
 }
 function execute(){
  if(window.BreadboardWorkbench?.isActive()&&window.BreadboardWorkbench.prepare?.()===false)return false;
  if(!editor().active)return window.GuidedLab.run();
  if(!editor().readFields())return false;
  editor().run();return true;
 }
 nav.addEventListener('click',e=>{try{const step=e.target.closest('[data-flow-step]');if(step)go(Number(step.dataset.flowStep));}catch(error){note(error.message);}});
 const menus=[...nav.querySelectorAll('details')];
 for(const menu of menus){
  const summary=menu.querySelector('summary');
  function close(restoreFocus){menu.open=false;if(restoreFocus)summary.focus({preventScroll:true});}
  menu.addEventListener('click',event=>{if(event.target.closest('button,a'))close(true);},true);
  menu.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&menu.open){event.preventDefault();event.stopPropagation();close(true);}
  });
  menu.addEventListener('toggle',()=>{if(menu.open)for(const other of menus)if(other!==menu)other.open=false;});
  document.addEventListener('pointerdown',event=>{if(menu.open&&!menu.contains(event.target))close(false);});
 }
 window.LabWorkflow={go,execute,measure:()=>go(2),comparison,revisions};
 function measureMenu(){
  let d=$('studentMeasurements');
  if(!d){
   d=document.createElement('dialog');d.id='studentMeasurements';d.className='workbench-dialog';
   d.setAttribute('aria-labelledby','studentMeasurementsTitle');
   d.innerHTML='<div class="dialog-heading"><div><h2 id="studentMeasurementsTitle">Misure</h2><p data-measure-context></p></div><button type="button" class="icon-button" data-measure-close aria-label="Chiudi misure">×</button></div><div class="measure-menu" data-measure-list></div>';
   document.body.append(d);
   d.addEventListener('click',e=>{
    if(e.target.closest('[data-measure-close]')){d.close();return;}
    const id=e.target.closest('[data-measure-action]')?.dataset.measureAction;
    if(!id)return;
    try{
     const doc=JSON.parse(text()),analysis=doc.mode==='free'?doc.settings.analysis:doc.analysis;
     if(id==='tips'){d.close();window.MeasurementGuideUI.open();}
     else if(id==='comparison')window.MeasurementComparison.open();
     else if(id==='curves')comparison();
     else if(id==='notebook')window.StudentNotebook.open();
     else if(id==='rc')window.rcWorkbench.open();
     else if(id==='ac')window.acWorkbench.open();
     else if(id==='opamp')window.opampWorkbench.open({plot:analysis==='bode'?'bandwidth':'vtc'});
     else if(id==='data')window.labWorkbench.open();
     else{
      d.close();editor().panel=id==='probes'?'probes':'analysis';editor().showProperties(true);editor().renderInspector();
     }
    }catch(error){note(error.message);}
   });
  }
  const render=()=>{
   const doc=editor().active?window.FreeModel.clone(editor().doc):window.GuidedLab.document();
   const tools=W.measurements(doc);
   const groups=[
    ['Puntali e dati',[
     ...(window.MeasurementGuideUI?.available()?[{id:'tips',label:'Posizione dei puntali'}]:[]),
     {id:'comparison',label:'Confronta misure raccolte in laboratorio'},
     ...tools.filter(item=>item.id==='data'),
     {id:'notebook',label:'Quaderno dell’esperienza'}
    ]],
    ['Analisi e confronti',[
     ...tools.filter(item=>item.id!=='data'),
     {id:'curves',label:'Confronto A/B tra simulazioni'}
    ]]
   ];
   d.querySelector('[data-measure-context]').textContent=doc.mode==='free'?doc.name:LName(doc);
   const list=d.querySelector('[data-measure-list]');
   const html=groups.map(([title,items])=>'<section><h3>'+title+'</h3>'+items.map(({id,label})=>
    '<button type="button" data-measure-action="'+id+'">'+esc(label)+'</button>'
   ).join('')+'</section>').join('');
   if(list.innerHTML!==html){
    const focus=list.contains(document.activeElement)?document.activeElement.dataset.measureAction:null;
    list.innerHTML=html;
    if(focus)list.querySelector('[data-measure-action="'+focus+'"]')?.focus({preventScroll:true});
   }
  };
  d.refreshContext=render;render();(window.StudentDock?.open(d)||d.showModal());
 }
 document.addEventListener('student-context-updated',()=>{const d=document.getElementById('studentMeasurements');if(d?.open)try{d.refreshContext?.();}catch(error){d.querySelector('[data-measure-context]').textContent=error.message;}});
 function LName(doc){return window.LabModel.CATALOG.find(c=>c.id===doc.experiment)?.name||doc.name;}
 function refreshMeasureActions(){const doc=editor().active?editor().doc:window.GuidedLab.document(),allowed=W.measurements(doc,true).map(item=>item.id);for(const id of ['rc','ac','opamp'])for(const button of document.querySelectorAll('[data-open-'+id+']')){const disabled=!allowed.includes(id);if(button.disabled!==disabled)button.disabled=disabled;const title=disabled?'Questa misura richiede un circuito '+(id==='opamp'?'con operazionale.':'RC.'):'';if(button.title!==title)button.title=title;}}
 const measureObserver=new MutationObserver(refreshMeasureActions);measureObserver.observe(document.body,{childList:true});for(const id of ['inspectorContent','freeInspectorContent'])measureObserver.observe($(id),{childList:true,subtree:true});document.addEventListener('circuit-lab-mode',refreshMeasureActions);document.addEventListener('guided-lab-state',refreshMeasureActions);refreshMeasureActions();

 function capture(name){const doc=JSON.parse(text()),e=editor(),config=e.active?(e.result&&!e.busy&&!e.fieldError&&e.lastPlotAnalysis===e.doc.settings.analysis?e.plot.config:null):window.GuidedLab.plotSnapshot();return W.curve(doc,config,name);}
 function comparison(){
  const d=dialog('Confronto A/B tra simulazioni',`
   <div class="ab-source">
    <label>Nome del riferimento A <input id="flowCurveName" maxlength="80" value="Riferimento"></label>
    <div class="flow-actions"><button id="flowFreeze">Conserva curva attuale come A</button><button id="flowCompare">Confronta con la curva attuale B</button></div>
    <p id="flowCurveInfo"></p>
    <details><summary>Importa o scarica il riferimento</summary><div class="flow-actions"><button id="flowCurveDownload">Scarica A con il progetto</button><label>Riapri curva A <input id="flowCurveImport" type="file" accept=".json"></label></div></details>
   </div>
   <section data-ab-result hidden>
    <div class="ab-toolbar"><label>Vista <select data-ab-view><option value="overlay">Sovrapposte</option><option value="side">Affiancate · assi sincronizzati</option></select></label><div role="group" aria-label="Zoom del confronto"><button type="button" data-ab-zoom="out" aria-label="Riduci confronto">−</button><button type="button" data-ab-zoom="in" aria-label="Ingrandisci confronto">+</button><button type="button" data-ab-zoom="fit">Tutto</button></div></div>
    <div id="flowCompareLegend" class="ab-legend"></div>
    <div data-ab-overlay class="flow-plot-wrap"><svg id="flowComparePlot" role="img" aria-label="Confronto sovrapposto A e B"></svg></div>
    <div class="ab-grid" data-ab-side hidden>
     <section><h3 data-ab-name="a"></h3><div class="flow-plot-wrap"><svg id="flowComparePlotA" role="img" aria-label="Curva di riferimento A"></svg></div></section>
     <section><h3 data-ab-name="b"></h3><div class="flow-plot-wrap"><svg id="flowComparePlotB" role="img" aria-label="Curva attuale B al momento del confronto"></svg></div></section>
    </div>
    <p id="flowCurveReadout" role="status"></p>
    <details><summary>Parametri e riferimenti delle due simulazioni</summary><pre id="flowCompareContext"></pre></details>
   </section>`);
  d.classList.add('simulation-compare');
  const q=selector=>d.querySelector(selector),plots=new Map(),mode=q('[data-ab-view]'),result=q('[data-ab-result]');
  const format=window.LabModel.format,info=q('#flowCurveInfo');
  let saved=rememberedCurve?.value,comparison,locked=false;
  if(!saved)try{const stored=read('curve');if(stored?.version)saved=W.restoreCurve(JSON.stringify(stored));}catch{}
  function describeA(){
   info.textContent=saved?'A · '+saved.name+' · '+new Date(saved.date).toLocaleString('it-IT'):'Conserva una curva prima di modificare il circuito.';
   if(rememberedCurve?.persisted===false)info.append(' A è disponibile in questa scheda. Scaricala per poterla riaprire dopo una ricarica.');
  }
  function remember(next){
   let persisted=true;
   try{write('curve',next);}catch{persisted=false;}
   saved=next;rememberedCurve={value:next,persisted};clear();describeA();
  }
  function clear(){
   for(const plot of plots.values())plot.destroy();
   plots.clear();result.hidden=true;comparison=null;
  }
  d.addEventListener('close',clear,{once:true});
  function showReading(row){
   const {config,pairs}=comparison;
   const readings=config.series.filter(s=>Number.isFinite(row[s.key])).map(s=>s.label+' '+format(row[s.key],config.yUnit));
   for(const {a,b,label} of pairs){if(Number.isFinite(row[a])&&Number.isFinite(row[b]))readings.push('Δ B − A · '+label+' '+format(row[b]-row[a],config.yUnit));}
   q('#flowCurveReadout').textContent=[format(row.x,config.xUnit),...readings].join(' · ');
  }
  function synchronize(source){
   if(locked||mode.value!=='side')return;
   const state=source.exportState();
   if(!state)return;
   locked=true;
   try{for(const [key,plot] of plots)if(key!=='overlay'&&plot!==source)plot.restoreState(state);}
   finally{locked=false;}
  }
  function showView(){
   if(!comparison)return;
   const side=mode.value==='side';
   const previous=plots.get(side?'overlay':'a')?.exportState();
   q('[data-ab-overlay]').hidden=side;q('[data-ab-side]').hidden=!side;
   const {config}=comparison;
   for(const key of side?['a','b']:['overlay']){
    const suffix=key==='overlay'?'':key.toUpperCase();
    const series=key==='overlay'?config.series:config.series.filter(s=>s.key.startsWith(key==='a'?'c0_':'c1_'));
    let plot=plots.get(key);
    if(!plot){plot=new window.LabPlot(q('#flowComparePlot'+suffix),row=>{if(!locked)showReading(row);},()=>synchronize(plot));plots.set(key,plot);}
    const visible={...config,scope:false,series,sharedComparisonSeries:config.series};
    if(!plot.data.length)plot.set(visible);
    if(previous)plot.restoreState(previous);else plot.draw();
   }
  }
  q('#flowFreeze').onclick=guard(d,()=>remember(capture(q('#flowCurveName').value)));
  q('#flowCompare').onclick=guard(d,()=>{
   if(!saved)throw Error('Conserva o riapri la curva A.');
   const b=capture('Corrente');
   if(saved.config.trajectory||b.config.trajectory||saved.doc.analysis==='xy'||b.doc.analysis==='xy')throw Error('Per il confronto A/B scegli un’analisi con ascissa univoca, come Transitorio, Bode o scansione Vpp.');
   const config=W.compare(saved,b),seriesA=saved.config.series.filter(s=>s.visible!==false),seriesB=b.config.series.filter(s=>s.visible!==false);
   if(!seriesA.length||!seriesB.length)throw Error('Rendi visibile almeno una traccia in entrambe le curve.');
   const pairs=seriesA.flatMap((trace,index)=>{
    const other=seriesB.findIndex(s=>s.key===trace.key);return other<0?[]:[{a:'c0_'+index,b:'c1_'+other,label:trace.label}];
   });
   clear();comparison={config,pairs};result.hidden=false;
   q('[data-ab-name="a"]').textContent='A · '+saved.name;
   q('[data-ab-name="b"]').textContent='B · Simulazione al momento del confronto';
   q('#flowCompareLegend').replaceChildren(...config.series.map(s=>{const label=document.createElement('span');label.style.color=s.color;label.textContent=(s.dash?'┄ ':'━ ')+s.label;return label;}));
   q('#flowCompareContext').textContent=JSON.stringify({A:saved.doc,B:b.doc},null,2);showView();
  });
  mode.addEventListener('change',showView);
  q('.ab-toolbar').addEventListener('click',event=>{
   const action=event.target.closest('[data-ab-zoom]')?.dataset.abZoom,plot=plots.get(mode.value==='side'?'a':'overlay');
   if(!action||!plot)return;
   if(action==='fit')plot.fit();else plot.zoom(action==='in'?1.5:1/1.5);
  });
  q('#flowCurveDownload').onclick=guard(d,()=>{if(!saved)throw Error('Nessuna curva A.');editor().download(JSON.stringify(saved,null,2),'application/json','confronto-A.json');});
  q('#flowCurveImport').onchange=guard(d,async()=>{
   const file=q('#flowCurveImport').files[0];if(!file)return;
   if(file.size>6000000)throw Error('Curva oltre 6 MB.');
   const next=W.restoreCurve(await file.text());if(!d.open)return;
   remember(next);
  });
  describeA();
 }
 function revisions(){const d=dialog('Versioni nominate e sessioni','<label>Nome della versione <input id="flowRevisionName" maxlength="80" placeholder="Prima della modifica"></label><div class="flow-actions"><button id="flowRevisionSave">Conserva versione</button><label>Riapri ZIP di sessione <input id="flowSessionImport" type="file" accept=".zip"></label></div><p>Le versioni conservano il progetto completo e si scaricano come JSON. Riaprire una versione conserva prima il lavoro attuale. Lo ZIP viene importato come nuova sessione; i risultati vengono ricalcolati.</p><div id="flowRevisionList"></div>');let rows=read('revisions');const render=()=>{const list=d.querySelector('#flowRevisionList');list.replaceChildren();rows.forEach((r,i)=>{const row=document.createElement('div');row.className='flow-entry';const label=document.createElement('strong');label.textContent=r.name+' · '+r.date;row.append(label);const context=document.createElement('small');try{const saved=window.LocalProjects.readJSON(r.text);context.textContent=(saved.mode==='free'?'Editor libero':LName(saved))+' · '+(saved.mode==='free'?saved.settings.analysis:saved.analysis)+' · progetto conservato; risultati ricalcolati alla riapertura';}catch{context.textContent='Copia da verificare prima dell’apertura';}row.append(context);const difference=document.createElement('button');difference.textContent='Differenze dal progetto aperto';difference.onclick=guard(d,()=>window.StudentProjects.compare(r.text));row.append(difference);const remove=document.createElement('button');remove.textContent='Rimuovi versione';remove.onclick=guard(d,()=>{write('removedRevision',r);rows=rows.filter((_,index)=>index!==i);write('revisions',rows);render();});row.append(remove);for(const [title,fn]of [['Riapri',()=>{window.LocalProjects.readJSON(r.text);const backup={name:'Prima del recupero',date:new Date().toISOString(),text:text()};write('recovery',backup);window.ProjectPanel.importText(r.text);d.close();}],['Scarica JSON',()=>editor().download(r.text,'application/json','versione-'+i+'.json')]]){const b=document.createElement('button');b.textContent=title;b.onclick=guard(d,fn);row.append(b);}list.append(row);});};const recovery=document.createElement('button');recovery.textContent='Scarica copia prima dell’ultimo ripristino';recovery.onclick=guard(d,()=>{const r=read('recovery');if(!r?.text)throw Error('Nessun ripristino precedente.');editor().download(r.text,'application/json','prima-del-ripristino.json');});d.querySelector('.flow-actions').append(recovery);const undoRemoval=document.createElement('button');undoRemoval.textContent='Recupera versione rimossa';undoRemoval.onclick=guard(d,()=>{const r=read('removedRevision');if(!r?.text)throw Error('Nessuna versione rimossa.');if(rows.length>=24)throw Error('Libera un posto prima del recupero.');rows=[r,...rows];write('revisions',rows);write('removedRevision',null);render();});d.querySelector('.flow-actions').append(undoRemoval);render();d.querySelector('#flowRevisionSave').onclick=guard(d,()=>{if(rows.length>=24)throw Error('Limite 24 versioni.');const name=d.querySelector('input').value.trim();if(!name)throw Error('Assegna un nome alla versione.');const next=[{name,date:new Date().toISOString(),text:text()},...rows];write('revisions',next);rows=next;render();});d.querySelector('#flowSessionImport').onchange=guard(d,async()=>{const f=d.querySelector('#flowSessionImport').files[0];if(!f)return;if(f.size>40000000)throw Error('Sessione oltre 40 MB.');await window.GuidedSessions.importArchive(new Uint8Array(await f.arrayBuffer()));d.close();});}
 const reorder=document.createElement('button');reorder.className='button';reorder.textContent='Riordina schema';reorder.onclick=()=>{try{if(!editor().active)throw Error('Apri il circuito nell’editor libero per riordinarlo.');text();const before=JSON.stringify(editor().doc),candidate=W.arrange(editor().doc),d=dialog('Anteprima del riordino','<p>Componenti allineati e distanziati; fili scelti per ridurre gli attraversamenti di simboli ed etichette. Le connessioni elettriche restano identiche. Puoi annullare dopo l’applicazione.</p><svg id="flowLayoutPreview"></svg><div class="flow-actions"><button id="flowLayoutApply">Applica disposizione</button></div>'),canvas=new window.FreeCanvas(d.querySelector('svg'),{select(){},pin(){},move(){},add(){}});canvas.render(candidate,null,'select',null);canvas.fit();d.querySelector('#flowLayoutApply').onclick=guard(d,()=>{if(before!==JSON.stringify(editor().doc))throw Error('Il circuito è cambiato: prepara una nuova anteprima.');editor().change(doc=>{doc.components=candidate.components;doc.wires=candidate.wires;},true,false);editor().canvas.fit();d.close();});}catch(e){note(e.message);}};
 const toolbar=document.querySelector('.free-tools .free-tool-group:last-child');toolbar?.append(reorder);
 document.addEventListener('click',e=>{const metric=e.target.closest('.metric');if(!metric)return;if(!editor().active&&window.LabModel.isRadiation(window.GuidedLab.parameters())){dialog('Formula e ipotesi','<p><strong>'+esc(metric.textContent)+'</strong></p><p>'+esc(window.RadiationModel.explanation(metric.textContent))+'</p>');return;}const label=metric.textContent,kind=/CMRR/i.test(label)?'cmrr':/τ|tempo/i.test(label)?'tau':/guadagno|A_D|A_C|Aᴅ|Aᴄ/.test(label)?'gain':'cutoff',info={gain:['Guadagno e riferimento','Il guadagno è un rapporto tra uscita e ingresso: in V/V per le tensioni, in dB come 20 log₁₀|Vout/Vin|. A_D usa l’ingresso differenziale, A_C quello comune. Verifica frequenza, punto di lavoro e riferimento dei due canali.','data-open-opamp'],tau:['Costante di tempo τ','Per una RC semplice: τ = R·C, in secondi. Il riferimento nominale è distinto dalla costante stimata con un fit. Con carichi e capacità degli strumenti possono comparire più poli.','data-open-rc'],cutoff:['Taglio e banda','Per una RC semplice: fc = 1/(2πRC). Il taglio della curva si legge a −3 dB rispetto al riferimento dichiarato. Non coincide necessariamente con quello nominale; massimo nell’intervallo e G₀ dichiarato sono riferimenti diversi.','data-open-ac'],cmrr:['Reiezione del modo comune','CMRR = |Ad/Ac|; in dB: 20 log₁₀(CMRR). Servono le due eccitazioni, la stessa frequenza e lo stesso punto di lavoro. Il modello comprende il montaggio e i carichi, non il CMRR intrinseco del chip.','data-open-opamp']}[kind];const d=dialog(info[0],'<p><strong>'+esc(label)+'</strong></p><p>'+info[1]+'</p><p>Origine: i valori nominali e i rapporti resistivi sono riferimenti del modello; le letture a una frequenza e i tagli della curva derivano dalla simulazione. I fit dei dati sperimentali sono distinti e si consultano nel pannello delle misure. Un’incertezza sperimentale richiede dati e contributi dichiarati; non deriva dal numero di punti simulati.</p><button '+info[2]+'>Apri misure, grafico e riferimenti</button>');d.querySelector('button['+info[2]+']').addEventListener('click',()=>d.close(),true);});
 const decorateMetrics=()=>{for(const m of document.querySelectorAll('.metric'))if(!m.hasAttribute('role')){m.setAttribute('role','button');m.tabIndex=0;m.setAttribute('aria-label',m.textContent+' · formula e ipotesi');m.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();m.click();}});}};new MutationObserver(decorateMetrics).observe($('summary'),{childList:true,subtree:true});decorateMetrics();
})();
