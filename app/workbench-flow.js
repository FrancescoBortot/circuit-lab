/* Local workflow UI; snapshots remain historical, never masquerade as live results. */
(() => {
 'use strict';const $=id=>document.getElementById(id),W=window.WorkbenchTools,F=window.LabFiles,esc=F.esc;
 const editor=()=>window.circuitEditor,owner=()=>editor().active?editor():window.GuidedLab;
 const text=()=>{const s=owner().snapshot();if(!s)throw Error('Correggi prima il valore indicato.');return s;};
 const read=(key)=>{const raw=localStorage.getItem('cl-flow-'+key);return raw?JSON.parse(raw):[];},write=(key,value)=>{const s=JSON.stringify(value);if(s.length>12000000)throw Error('Archivio pieno: scarica le copie.');localStorage.setItem('cl-flow-'+key,s);};
 const note=s=>editor().note(s,true);
 function dialog(title,html){const d=document.createElement('dialog');d.className='workbench-dialog';d.innerHTML='<div class="dialog-heading"><h2>'+esc(title)+'</h2><button class="icon-button" data-flow-close aria-label="Chiudi">×</button></div>'+html+'<p class="flow-status" role="status"></p>';d.addEventListener('click',e=>{if(e.target.closest('[data-flow-close]'))d.close();});d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();return d;}
 function guard(d,fn){return async()=>{try{d.querySelector('.flow-status').textContent='';await fn();}catch(e){d.querySelector('.flow-status').textContent=e.message;}};}
 const nav=document.createElement('nav');nav.className='workbench-flow';nav.setAttribute('aria-label','Strumenti del laboratorio');
 nav.innerHTML=['Circuito','Simulazione','Misure','File'].map((label,i)=>'<button type="button" data-flow-step="'+i+'"'+(i>=2?' aria-haspopup="dialog"':'')+'>'+label+'</button>').join('');
 $('appLayout').before(nav);
 new ResizeObserver(()=>document.documentElement.style.setProperty('--flow-height',nav.offsetHeight+'px')).observe(nav);
 function go(n){
  if(!Number.isInteger(n)||n<0||n>3)return false;
  if(window.BreadboardWorkbench?.isActive()&&window.BreadboardWorkbench.prepare?.()===false)return false;
  const free=editor().active;if(free?!editor().readFields():window.GuidedLab.snapshot()===null)return false;
  if(n===0){if(!window.BreadboardWorkbench?.isActive()){if(free){editor().setWorkspaceView('circuit');editor().panel='component';editor().showProperties(true);editor().renderInspector();}else{window.GuidedLab.focusPanel('components');window.GuidedLab.setWorkspaceView('circuit');}}}
  else if(n===1){window.BreadboardWorkbench?.setMode(false);if(free){editor().setWorkspaceView('plot');editor().panel='analysis';editor().showProperties(true);editor().renderInspector();}else{window.GuidedLab.focusPanel('analysis');window.GuidedLab.setWorkspaceView('plot');}}
  if(n===1&&(document.documentElement?.clientWidth??1280)<=760){document.body.classList.add('student-library-collapsed');document.querySelector('[data-student-library]')?.setAttribute('aria-expanded','false');if(free)editor().showProperties(false);else window.GuidedLab.showInspector(false);}
   else if(n===2)measureMenu();else if(n===3){if(window.StudentProjects)window.StudentProjects.open();else window.ProjectPanel.show();}
  nav.querySelectorAll('[data-flow-step]').forEach(b=>b.setAttribute('aria-current',String(Number(b.dataset.flowStep)===n)));$('flowRun').hidden=n!==1;document.dispatchEvent(new Event('student-workflow'));return true;
 }
 function execute(){if(window.BreadboardWorkbench?.isActive()&&window.BreadboardWorkbench.prepare?.()===false)return false;if(editor().active){if(!editor().readFields())return false;editor().run();return true;}return window.GuidedLab.run();}
 const run=document.createElement('button');run.id='flowRun';run.className='primary';run.hidden=true;run.textContent='Esegui simulazione';nav.append(run);run.addEventListener('click',execute);
 nav.addEventListener('click',e=>{try{const step=e.target.closest('[data-flow-step]');if(step)go(Number(step.dataset.flowStep));}catch(error){note(error.message);}});
 const tools=document.createElement('details');
 tools.className='student-more-tools';
 tools.innerHTML='<summary>Strumenti</summary><div class="tools-menu"><section><h3>Banco e simulazione</h3><button type="button" data-open-bench>Generatore e sonde</button><button type="button" data-open-parameters>Scansioni e tolleranze</button></section><section data-tool-view><h3>Vista e aiuto</h3></section></div>';
 nav.append(tools);
 const summary=tools.querySelector('summary');
 function closeTools(restoreFocus=false){
  tools.open=false;
  if(restoreFocus)summary.focus({preventScroll:true});
 }
 tools.addEventListener('click',event=>{if(event.target.closest('button'))closeTools(tools.contains(document.activeElement));});
 tools.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&tools.open){event.preventDefault();event.stopPropagation();closeTools(true);}
 });
 document.addEventListener('pointerdown',event=>{if(tools.open&&!tools.contains(event.target))closeTools();});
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
     {id:'comparison',label:'Confronto misure e simulazione'},
     ...tools.filter(item=>item.id==='data'),
     {id:'notebook',label:'Quaderno dell’esperienza'}
    ]],
    ['Analisi e confronti',[
     ...tools.filter(item=>item.id!=='data'),
     {id:'curves',label:'Confronto tra simulazioni'}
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
 function comparison(){const d=dialog('Confronta due simulazioni','<p>Conserva A, modifica il circuito, poi confronta B. Assi e unità devono coincidere. I campioni originali e le impostazioni restano associati a ogni curva. Il disegno interpola solo all’interno dei rispettivi intervalli.</p><label>Nome curva A <input id="flowCurveName" maxlength="80" value="Riferimento"></label><div class="flow-actions"><button id="flowFreeze">Conserva questa curva</button><button id="flowCompare">Confronta con la curva attuale B</button><button id="flowCurveDownload">Scarica A con il progetto</button><label>Riapri curva A <input id="flowCurveImport" type="file" accept=".json"></label></div><div id="flowCurveInfo"></div><div id="flowCompareLegend" class="flow-actions"></div><div class="flow-plot-wrap"><svg id="flowComparePlot" role="img" aria-label="Confronto delle simulazioni A e B"></svg></div><p id="flowCurveReadout" role="status"></p><details><summary>Parametri e riferimenti delle due simulazioni</summary><pre id="flowCompareContext"></pre></details>');let saved;try{const stored=read('curve');saved=stored?.version?W.restoreCurve(JSON.stringify(stored)):null;}catch{}let plot;d.addEventListener('close',()=>plot?.destroy(),{once:true});
 d.querySelector('#flowFreeze').onclick=guard(d,()=>{const next=capture(d.querySelector('input').value);write('curve',next);saved=next;d.querySelector('#flowCurveInfo').textContent='A conservata: '+next.name+' · '+new Date(next.date).toLocaleString('it-IT');});
 d.querySelector('#flowCompare').onclick=guard(d,()=>{if(!saved)throw Error('Conserva prima la curva A.');const b=capture('Attuale'),config=W.compare(saved,b);plot??=new window.LabPlot(d.querySelector('svg'),row=>{d.querySelector('#flowCurveReadout').textContent=window.LabModel.format(row.x,plot.config.xUnit)+' · '+plot.series.map(s=>s.label+': '+window.LabModel.format(row[s.key],plot.config.yUnit)).join(' | ');});plot.set(config);d.querySelector('#flowCompareLegend').replaceChildren(...config.series.map(s=>{const label=document.createElement('span');label.style.color=s.color;label.textContent=(s.dash?'┄ ':'━ ')+s.label;return label;}));d.querySelector('pre').textContent=JSON.stringify({A:saved.doc,B:b.doc},null,2);});d.querySelector('#flowCurveDownload').onclick=guard(d,()=>{if(!saved)throw Error('Nessuna curva A.');editor().download(JSON.stringify(saved,null,2),'application/json','confronto-A.json');});d.querySelector('#flowCurveImport').onchange=guard(d,async()=>{const file=d.querySelector('#flowCurveImport').files[0];if(!file)return;if(file.size>6000000)throw Error('Curva oltre 6 MB.');const next=W.restoreCurve(await file.text());write('curve',next);saved=next;d.querySelector('#flowCurveInfo').textContent='A importata: '+next.name;});if(saved)d.querySelector('#flowCurveInfo').textContent='A conservata: '+saved.name+' · '+new Date(saved.date).toLocaleString('it-IT');
 }
 function revisions(){const d=dialog('Versioni nominate e sessioni','<label>Nome della versione <input id="flowRevisionName" maxlength="80" placeholder="Prima della modifica"></label><div class="flow-actions"><button id="flowRevisionSave">Conserva versione</button><label>Riapri ZIP di sessione <input id="flowSessionImport" type="file" accept=".zip"></label></div><p>Le versioni conservano il progetto completo e si scaricano come JSON. Riaprire una versione conserva prima il lavoro attuale. Lo ZIP viene importato come nuova sessione; i risultati vengono ricalcolati.</p><div id="flowRevisionList"></div>');let rows=read('revisions');const render=()=>{const list=d.querySelector('#flowRevisionList');list.replaceChildren();rows.forEach((r,i)=>{const row=document.createElement('div');row.className='flow-entry';const label=document.createElement('strong');label.textContent=r.name+' · '+r.date;row.append(label);const context=document.createElement('small');try{const saved=window.LocalProjects.readJSON(r.text);context.textContent=(saved.mode==='free'?'Editor libero':LName(saved))+' · '+(saved.mode==='free'?saved.settings.analysis:saved.analysis)+' · progetto conservato; risultati ricalcolati alla riapertura';}catch{context.textContent='Copia da verificare prima dell’apertura';}row.append(context);const difference=document.createElement('button');difference.textContent='Differenze dal progetto aperto';difference.onclick=guard(d,()=>window.StudentProjects.compare(r.text));row.append(difference);const remove=document.createElement('button');remove.textContent='Rimuovi versione';remove.onclick=guard(d,()=>{write('removedRevision',r);rows=rows.filter((_,index)=>index!==i);write('revisions',rows);render();});row.append(remove);for(const [title,fn]of [['Riapri',()=>{window.LocalProjects.readJSON(r.text);const backup={name:'Prima del recupero',date:new Date().toISOString(),text:text()};write('recovery',backup);window.ProjectPanel.importText(r.text);d.close();}],['Scarica JSON',()=>editor().download(r.text,'application/json','versione-'+i+'.json')]]){const b=document.createElement('button');b.textContent=title;b.onclick=guard(d,fn);row.append(b);}list.append(row);});};const recovery=document.createElement('button');recovery.textContent='Scarica copia prima dell’ultimo ripristino';recovery.onclick=guard(d,()=>{const r=read('recovery');if(!r?.text)throw Error('Nessun ripristino precedente.');editor().download(r.text,'application/json','prima-del-ripristino.json');});d.querySelector('.flow-actions').append(recovery);const undoRemoval=document.createElement('button');undoRemoval.textContent='Recupera versione rimossa';undoRemoval.onclick=guard(d,()=>{const r=read('removedRevision');if(!r?.text)throw Error('Nessuna versione rimossa.');if(rows.length>=24)throw Error('Libera un posto prima del recupero.');rows=[r,...rows];write('revisions',rows);write('removedRevision',null);render();});d.querySelector('.flow-actions').append(undoRemoval);render();d.querySelector('#flowRevisionSave').onclick=guard(d,()=>{if(rows.length>=24)throw Error('Limite 24 versioni.');const name=d.querySelector('input').value.trim();if(!name)throw Error('Assegna un nome alla versione.');const next=[{name,date:new Date().toISOString(),text:text()},...rows];write('revisions',next);rows=next;render();});d.querySelector('#flowSessionImport').onchange=guard(d,async()=>{const f=d.querySelector('#flowSessionImport').files[0];if(!f)return;if(f.size>40000000)throw Error('Sessione oltre 40 MB.');await window.GuidedSessions.importArchive(new Uint8Array(await f.arrayBuffer()));d.close();});}
 const reorder=document.createElement('button');reorder.className='button';reorder.textContent='Riordina schema';reorder.onclick=()=>{try{if(!editor().active)throw Error('Apri il circuito nell’editor libero per riordinarlo.');text();const before=JSON.stringify(editor().doc),candidate=W.arrange(editor().doc),d=dialog('Anteprima del riordino','<p>Componenti allineati e distanziati; fili scelti per ridurre gli attraversamenti di simboli ed etichette. Le connessioni elettriche restano identiche. Puoi annullare dopo l’applicazione.</p><svg id="flowLayoutPreview"></svg><div class="flow-actions"><button id="flowLayoutApply">Applica disposizione</button></div>'),canvas=new window.FreeCanvas(d.querySelector('svg'),{select(){},pin(){},move(){},add(){}});canvas.render(candidate,null,'select',null);canvas.fit();d.querySelector('#flowLayoutApply').onclick=guard(d,()=>{if(before!==JSON.stringify(editor().doc))throw Error('Il circuito è cambiato: prepara una nuova anteprima.');editor().change(doc=>{doc.components=candidate.components;doc.wires=candidate.wires;},true,false);editor().canvas.fit();d.close();});}catch(e){note(e.message);}};
 const toolbar=document.querySelector('#freeRun')?.parentElement;toolbar?.append(reorder);
 document.addEventListener('click',e=>{const metric=e.target.closest('.metric');if(!metric)return;if(!editor().active&&window.LabModel.isRadiation(window.GuidedLab.parameters())){dialog('Formula e ipotesi','<p><strong>'+esc(metric.textContent)+'</strong></p><p>'+esc(window.RadiationModel.explanation(metric.textContent))+'</p>');return;}const label=metric.textContent,kind=/CMRR/i.test(label)?'cmrr':/τ|tempo/i.test(label)?'tau':/guadagno|A_D|A_C|Aᴅ|Aᴄ/.test(label)?'gain':'cutoff',info={gain:['Guadagno e riferimento','Il guadagno è un rapporto tra uscita e ingresso: in V/V per le tensioni, in dB come 20 log₁₀|Vout/Vin|. A_D usa l’ingresso differenziale, A_C quello comune. Verifica frequenza, punto di lavoro e riferimento dei due canali.','data-open-opamp'],tau:['Costante di tempo τ','Per una RC semplice: τ = R·C, in secondi. Il riferimento nominale è distinto dalla costante stimata con un fit. Con carichi e capacità degli strumenti possono comparire più poli.','data-open-rc'],cutoff:['Taglio e banda','Per una RC semplice: fc = 1/(2πRC). Il taglio della curva si legge a −3 dB rispetto al riferimento dichiarato. Non coincide necessariamente con quello nominale; massimo nell’intervallo e G₀ dichiarato sono riferimenti diversi.','data-open-ac'],cmrr:['Reiezione del modo comune','CMRR = |Ad/Ac|; in dB: 20 log₁₀(CMRR). Servono le due eccitazioni, la stessa frequenza e lo stesso punto di lavoro. Il modello comprende il montaggio e i carichi, non il CMRR intrinseco del chip.','data-open-opamp']}[kind];const d=dialog(info[0],'<p><strong>'+esc(label)+'</strong></p><p>'+info[1]+'</p><p>Origine: i valori nominali e i rapporti resistivi sono riferimenti del modello; le letture a una frequenza e i tagli della curva derivano dalla simulazione. I fit dei dati sperimentali sono distinti e si consultano nel pannello delle misure. Un’incertezza sperimentale richiede dati e contributi dichiarati; non deriva dal numero di punti simulati.</p><button '+info[2]+'>Apri misure, grafico e riferimenti</button>');d.querySelector('button['+info[2]+']').addEventListener('click',()=>d.close(),true);});
 const decorateMetrics=()=>{for(const m of document.querySelectorAll('.metric'))if(!m.hasAttribute('role')){m.setAttribute('role','button');m.tabIndex=0;m.setAttribute('aria-label',m.textContent+' · formula e ipotesi');m.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();m.click();}});}};new MutationObserver(decorateMetrics).observe($('summary'),{childList:true,subtree:true});decorateMetrics();
})();
