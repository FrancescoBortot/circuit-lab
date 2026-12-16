/* Physical assembly view. Geometry is rebuilt only when the circuit changes. */
(() => {
 'use strict';
 const LL=window.BreadboardLab,A=window.AssemblyGuide,B=window.BreadboardModel,R=window.BreadboardRender,M=window.FreeModel,L=window.LabModel,$=s=>document.querySelector(s),esc=R.esc;
 const STORAGE='cl-breadboard-view-v3',defaults={guided:false,free:false,tracks:false,allPins:false,schema:true,sideBySide:false,zoom:1,wiring:'signal',framing:'bench'};let settings={...defaults};
 try{const saved=JSON.parse(localStorage.getItem(STORAGE)||localStorage.getItem('cl-breadboard-view-v2')||localStorage.getItem('cl-breadboard-view')||'null'),modern=localStorage.getItem(STORAGE)!==null;if(saved){for(const key of ['guided','free','tracks','allPins',...(modern?['schema','sideBySide']:[])])if(typeof saved[key]==='boolean')settings[key]=saved[key];if(['power','full'].includes(saved.wiring))settings.wiring=saved.wiring;if(saved.framing==='board')settings.framing='board';if(modern&&Number.isFinite(saved.zoom)&&saved.zoom>=.7&&saved.zoom<=2)settings.zoom=saved.zoom;}}catch{}
 let labTab='assembly',benchReference=null,checkTrigger=null,construction={active:false,index:0},constructionPlan=[],packageChoices=[];
 let model=null,state={part:null,net:null,cable:null,step:3},modelKey='',contextKey='',documentEpoch=null,scheduled=false,refreshing=false,draftDirty=false,modelRevision=0,boardRevision=0;
 const root=document.createElement('section');root.className='bb-workbench';root.hidden=true;root.setAttribute('aria-label','Banco breadboard');
 root.innerHTML=`<section class="bb-guide" aria-labelledby="bbGuideTitle"><div class="bb-guide-heading"><div class="bb-guide-title"><h2 id="bbGuideTitle">Montaggio</h2></div><div class="bb-guide-tools"><button class="bb-primary" data-bb-command="build-start">Inizia montaggio</button><button class="bb-guide-exit" data-bb-command="build-stop" title="Torna alla vista completa della basetta e conserva il passo" hidden>← Esci dalla guida</button><button class="bb-primary" data-bb-command="build-check" hidden>Verifica montaggio</button><details class="bb-menu"><summary>Guida</summary><div class="bb-menu-panel"><button data-bb-command="lab-check">Lista di controllo</button><button data-bb-command="help" aria-haspopup="dialog">Come leggere la breadboard</button><button data-bb-command="build-restart" hidden>Ricomincia dal primo passo</button><span data-bb-guide-progress role="status">Sonde</span><div class="bb-guide-steps" role="group" aria-label="Passaggi della guida al montaggio">${[['Componenti','Posizione e valori'],['Alimentazione','V+, GND e V−'],['Generatore','Ingresso del segnale'],['Sonde','Letture e masse']].map(([name,hint],i)=>`<button data-bb-step="${i}" aria-pressed="${i===3}" aria-controls="bbBoardRegion" title="${hint}"><span class="bb-step-number" aria-hidden="true">${i+1}</span><strong>${name}</strong></button>`).join('')}<button data-bb-command="next" aria-label="Prossimo passaggio del montaggio">Avanti →</button></div></div></details><details class="bb-menu"><summary>Vista</summary><div class="bb-menu-panel"><div class="bb-framing-switch" role="group" aria-label="Inquadratura della breadboard"><button data-bb-framing="bench" aria-pressed="true">Banco intero</button><button data-bb-framing="board" aria-pressed="false">Primo piano basetta</button></div><fieldset class="bb-visible-options"><legend>Mostra nel disegno</legend><label><input type="checkbox" data-bb-setting="tracks">Contatti interni</label><label><input type="checkbox" data-bb-setting="allPins">Tutti i numeri dei pin</label><label><input type="checkbox" data-bb-setting="schema">Schema a colori</label></fieldset><button data-bb-command="export">Scarica SVG</button></div></details></div></div><div class="bb-build-panel" hidden><span data-bb-build-text role="status"></span><button data-bb-command="build-back">← Passo precedente</button><button class="bb-primary" data-bb-command="build-next">Avanti →</button><button data-bb-command="build-locate">Mostra i punti</button><button class="bb-primary" data-bb-command="build-return" hidden>Torna al passo</button><div class="bb-build-operation"><label>Stato di questa operazione<select data-bb-build-status>${Object.entries(A.statuses).map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label><details class="bb-build-index"><summary>Indice, note e controlli</summary><label>Filtra per componente<select data-bb-build-part></select></label><label>Vai a un’operazione<select data-bb-build-jump></select></label><label>Nota di questa operazione<textarea data-bb-guide-note maxlength="2000"></textarea></label><div class="bb-optional-checks"><p>Controlli suggeriti · facoltativi</p>${A.checks.map(([id,label])=>`<label><input type="checkbox" data-bb-checkpoint="${id}">${label}</label>`).join('')}</div></details></div><details><summary>Appunti del montaggio</summary><textarea data-bb-build-note maxlength="2000" aria-label="Appunti del montaggio"></textarea></details></div></section><div class="bb-toolbar"><button class="bb-pair-toggle" type="button" data-bb-command="pair" aria-pressed="false"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" aria-hidden="true"><rect x="2" y="4" width="16" height="12" rx="2"/><path d="M10 4v12"/></svg>Affianca schema e basetta</button><div class="bb-wiring-switch" role="group" aria-label="Cavi da mostrare"><strong>Cavi</strong><button data-bb-command="signal-view" aria-pressed="true">Segnale</button><button data-bb-command="power-view" aria-pressed="false">Alimentazione</button><button data-bb-command="full-view" aria-pressed="false">Tutti</button></div><details class="bb-menu bb-controls-main"><summary>Configurazione</summary><div class="bb-menu-panel"><div class="bb-package-control" data-bb-package-control hidden><label>Uso degli integrati TL082<select data-bb-package aria-label="Distribuzione degli operazionali nei TL082" aria-describedby="bbPackageSummary"></select></label><small id="bbPackageSummary" data-bb-package-summary role="status"></small></div><label class="bb-preset-control"><span>Prova da caricare</span><select data-bb-preset aria-label="Prova da caricare sulla breadboard"></select></label></div></details><div class="bb-options"><button data-bb-command="undo" aria-label="Annulla modifica breadboard">↶</button><button data-bb-command="redo" aria-label="Ripristina modifica breadboard">↷</button><button data-bb-command="zoom-out" aria-label="Riduci breadboard" title="Zoom breadboard: riduci">−</button><button data-bb-command="fit" aria-label="Ripristina zoom breadboard">100%</button><button data-bb-command="zoom-in" aria-label="Ingrandisci breadboard" title="Zoom breadboard: ingrandisci">+</button><button data-bb-command="show-schema">Vai allo schema ↓</button></div></div><div class="bb-message" role="status"></div><div class="bb-connection-strip" aria-live="polite"></div><div class="bb-layout"><div class="bb-visual"><div class="bb-board-panel"><div class="bb-board-heading"><h3>Basetta</h3><button data-bb-command="board-closeup" type="button" aria-pressed="false">Primo piano</button></div><div class="bb-location" data-bb-location="board" hidden><span role="status"></span><button data-bb-command="locate-schema">Mostra nello schema</button></div><div class="bb-board-wrap" id="bbBoardRegion"></div></div></div><aside class="bb-properties" aria-label="Componenti e collegamenti del banco"><details class="bb-property-panel" open><summary>Componenti e collegamenti</summary><div class="bb-property" tabindex="-1" aria-label="Dettagli della selezione"></div><details class="bb-part-browser" open><summary>Componenti e strumenti</summary><div class="bb-part-list" aria-label="Componenti e strumenti sulla breadboard"></div></details><details class="bb-net-options"><summary>Reti del circuito</summary><div class="bb-net-list" aria-label="Reti del circuito"></div></details><details class="bb-technical"><summary>Impostazioni degli strumenti</summary><p data-bb-dc-instruments hidden></p><label>Carico degli strumenti<select data-bb-instruments><option value="ideal">Ideale · nessun carico</option><option value="direct">Cavi diretti · carico reale</option><option value="probe10">Sonde ×10 · carico ridotto</option><option value="custom" disabled>Configurazione personalizzata</option></select></label><button data-bb-command="scope">Collegamenti strumenti</button><details><summary>Modello</summary><p>Montaggio generato dallo schema. Valori e segnali sono modificabili sul banco; i collegamenti si modificano in Schema. Alimentazioni e bypass dell'operazionale restano un modello didattico.</p><p>Una sola basetta, da 30 o 63 file secondo lo spazio necessario. Barre separate. Grafici e analisi sono nella vista Schema.</p></details></details></details></aside></div><div class="bb-schema-wrap"><div class="bb-schema-toolbar"><strong>Schema</strong><button data-bb-command="show-board">Torna al montaggio ↑</button><span>Incroci senza punto: nessun contatto.</span><div class="bb-schema-navigation" role="group" aria-label="Zoom dello schema a colori"><button data-bb-command="schema-out" aria-label="Riduci schema a colori" title="Riduci schema a colori"><svg><use href="#i-minus"/></svg></button><output data-bb-schema-scale>100%</output><button data-bb-command="schema-in" aria-label="Ingrandisci schema a colori" title="Ingrandisci schema a colori"><svg><use href="#i-plus"/></svg></button><button data-bb-command="schema-fit" aria-label="Adatta tutto lo schema a colori" title="Adatta tutto lo schema a colori"><svg><use href="#i-fit"/></svg></button></div></div><div class="bb-location" data-bb-location="schema" hidden><span role="status"></span><button data-bb-command="locate-board">Mostra sulla basetta</button></div><div class="bb-schema-viewport"><div class="bb-schema-content"></div></div></div>`;
 const notes=document.createElement('details');notes.className='bb-sheet-notes';notes.hidden=true;
 root.querySelector('.bb-guide').after(notes);
 document.body.append(root);
 const schemaWrap=root.querySelector('.bb-schema-wrap'),schemaPosition=document.createComment('Posizione dello schema a colori');
 schemaWrap.before(schemaPosition);
 const sideBySide=matchMedia('(min-width: 1280px)');
 const schemaViewport=root.querySelector('.bb-schema-viewport'),schemaContent=root.querySelector('.bb-schema-content');
 const phoneLayout=matchMedia('(max-width:760px)'),propertyPanel=root.querySelector('.bb-property-panel');
 propertyPanel.open=!phoneLayout.matches;
 let schemaBounds=null,schemaView=null;
 const schemaNavigation=window.CanvasInteraction.installViewport(schemaViewport,{
  acceptItem:event=>window.PhysicalBreadboardWorkbench?.active
   ?event.target.closest('.bb-schema [data-bb-ref]')
   :root.classList.contains('bb-side-by-side')&&event.target.closest('.bb-schema [role="button"]'),
  pan:(dx,dy)=>{
   const frame=schemaFrame();if(!frame)return;
   const {x,y,scale}=frame.view;
   schemaView={x:x-dx/scale,y:y-dy/scale,scale};applySchemaView();
  },
  zoom:(factor,from,to)=>{
   const frame=schemaFrame();if(!frame)return;
   const {view:{x,y,scale},cx,cy,minScale}=frame;
   const next=Math.max(minScale,Math.min(4,scale*factor));
   schemaView={x:x+(from.x-cx)/scale-(to.x-cx)/next,y:y+(from.y-cy)/scale-(to.y-cy)/next,scale:next};applySchemaView();
  },
  zoomStep:schemaZoomStep,fit:fitSchemaView
 });
 new ResizeObserver(applySchemaView).observe(schemaViewport);
 const sourceDialog=document.createElement('dialog');sourceDialog.className='bb-source-dialog';sourceDialog.setAttribute('aria-labelledby','bbSourceTitle');document.body.append(sourceDialog);let sourceTarget=null;
 const helpDialog=document.createElement('dialog');helpDialog.className='bb-help-dialog';helpDialog.setAttribute('aria-labelledby','bbHelpTitle');
 helpDialog.innerHTML=`<header><div><p>GUIDA ALLA BASETTA</p><h2 id="bbHelpTitle">Come leggere la breadboard</h2></div><button data-bb-help-close autofocus aria-label="Chiudi guida alla breadboard">Chiudi ×</button></header><div class="bb-help-content"><p class="bb-help-intro">La breadboard collega i terminali senza saldature. I fori sono collegati da lamelle interne: vicinanza e incroci dei fili, da soli, non creano un contatto.</p><figure><svg viewBox="0 0 680 225" role="img" aria-labelledby="bbHelpDiagramTitle bbHelpDiagramDesc" xmlns="http://www.w3.org/2000/svg"><title id="bbHelpDiagramTitle">Due file e quattro barre della breadboard</title><desc id="bbHelpDiagramDesc">I cinque fori da a2 a e2 sono collegati tra loro, separati da f2 fino a j2. La fila 1 è separata dalla fila 2. Le quattro barre laterali sono indipendenti e collegate in verticale.</desc><rect x="1" y="1" width="678" height="223" rx="12" fill="#eeeee2" stroke="#c8d0c0"/><rect x="315" y="46" width="50" height="150" rx="5" fill="#d7dbcc"/>${[50,82,598,630].map((x,i)=>`<path d="M${x} 65V185" stroke="${i%2?'#2867d8':'#d93545'}" stroke-width="7" opacity=".6"/><text x="${x}" y="32" text-anchor="middle" font-size="13" fill="#344b43">${['L1','L2','R1','R2'][i]}</text>${[75,110,145,180].map(y=>`<circle cx="${x}" cy="${y}" r="5" fill="#fff" stroke="#66775f"/>`).join('')}`).join('')}<path d="M145 145H285" stroke="#287c50" stroke-width="9" opacity=".5"/><path d="M395 145H535" stroke="#ad7828" stroke-width="9" opacity=".5"/>${[...'abcdefghij'].map((c,i)=>{const x=i<5?145+i*35:395+(i-5)*35;return `<text x="${x}" y="65" font-size="14" text-anchor="middle" fill="#344b43">${c}</text>${[100,145].map(y=>`<circle data-bb-help-hole="${c}${y===145?2:1}" cx="${x}" cy="${y}" r="6" fill="#fff" stroke="${y===145?(i<5?'#287c50':'#ad7828'):'#66775f'}" stroke-width="2"/>`).join('')}`}).join('')}<text x="115" y="105" font-size="14" fill="#344b43">1</text><text x="115" y="150" font-size="14" fill="#344b43">2</text><text x="215" y="201" font-size="14" text-anchor="middle" fill="#23633f">a2–e2: collegati</text><text x="465" y="201" font-size="14" text-anchor="middle" fill="#80581c">f2–j2: collegati</text><text x="340" y="217" font-size="11" text-anchor="middle" fill="#53654b">Canale: nessun contatto</text></svg><figcaption>Esempio delle prime due file. Ogni gruppo evidenziato è un collegamento interno distinto.</figcaption></figure><section class="bb-help-examples"><h3>Prova a seguire due fori</h3><div role="group" aria-label="Esempi di contatti della breadboard"><button data-bb-help-case="row">a2 e e2</button><button data-bb-help-case="column">a1 e a2</button><button data-bb-help-case="channel">e2 e f2</button></div><p data-bb-help-answer role="status">Scegli una coppia: i due fori vengono evidenziati nel disegno.</p></section><div class="bb-help-grid"><section><h3>1. Coordinate dei fori</h3><p>La lettera indica la colonna, il numero la fila: <strong>e12</strong> è il foro della colonna e, fila 12. Nel montaggio c’è sempre una sola basetta, da 30 o 63 file. Nei file esportati il prefisso <strong>M1:</strong> identifica questa stessa basetta.</p></section><section><h3>2. Gruppi da cinque</h3><p>Sulla stessa fila, <strong>a–e sono collegati</strong> tra loro e <strong>f–j sono collegati</strong> tra loro. Il canale centrale separa i due gruppi. Due file vicine sono indipendenti: a2 non è collegato ad a3.</p></section><section><h3>3. Barre laterali</h3><p><strong>L1, L2, R1 e R2</strong> sono quattro barre indipendenti, collegate in verticale. Nel modello ciascuna è continua; nessuna è già a massa o alimentata. Lo diventa con un cavo. Su una basetta reale controlla eventuali interruzioni delle barre prima di usarla.</p></section><section><h3>4. Componenti e operazionali</h3><p>I due capi di una resistenza o di un condensatore devono raggiungere gruppi distinti: inserirli nello stesso gruppo li cortocircuita. L’operazionale attraversa il canale centrale. Con la tacca in alto, i pin 1–4 scendono a sinistra e 5–8 risalgono a destra; nel TL082 V− è il pin 4 e V+ il pin 8.</p></section><section><h3>5. Fili, colori e incroci</h3><p>Un ponticello unisce i gruppi dei suoi due fori. <strong>Un incrocio nel disegno non è un contatto.</strong> Verde: ingresso; arancio: uscita; nero: GND; rosso e blu: V+ e V−. I colori aiutano a seguire i nodi; i contatti sono definiti dai fori e dai cavi.</p></section><section><h3>6. Seguire un collegamento</h3><p>Attiva <strong>Vista → Contatti interni</strong> per vedere le lamelle. Clicca un componente, scegli <strong>A/B o un pin</strong>, poi una destinazione: il percorso evidenzia le lamelle tratteggiate e i ponticelli continui. Il passaggio <strong>Componenti</strong> nasconde i cavi, ma mantiene il circuito completo nel calcolo.</p></section><section><h3>7. Dallo schema al componente reale</h3><p>Uno <strong>stesso nodo</strong> dello schema può occupare più gruppi di fori, uniti da ponticelli. Segui il nome e il colore del nodo, poi i due estremi evidenziati. Un punto di giunzione collega i rami nello schema; l’incrocio tra due tratti senza giunzione li lascia separati. La posizione grafica del componente non cambia il suo collegamento elettrico.</p></section><section><h3>8. Esempio: una resistenza verso massa</h3><p>Inserisci i due capi in <strong>e8 e f8</strong>: il canale centrale tiene separati i due gruppi. Se la barra R2 è stata collegata al riferimento GND, un ponticello tra <strong>j8 e R2</strong> porta a massa anche f8, perché f8–j8 condividono la stessa lamella. Il capo in e8 resta sull’altro nodo. È un esempio didattico: nella prova usa i punti evidenziati dal programma.</p></section><section><h3>9. Pinout del TL082</h3><p>Guarda l’integrato dall’alto, con tacca o riferimento in alto. Le due sezioni A e B hanno ingressi e uscite distinti, ma condividono l’alimentazione.</p><table><caption>TL082 a 8 pin · vista dall’alto</caption><thead><tr><th>Pin</th><th>Funzione</th><th>Pin</th><th>Funzione</th></tr></thead><tbody><tr><td>1</td><td>Uscita A</td><td>8</td><td>V+</td></tr><tr><td>2</td><td>Ingresso − A</td><td>7</td><td>Uscita B</td></tr><tr><td>3</td><td>Ingresso + A</td><td>6</td><td>Ingresso − B</td></tr><tr><td>4</td><td>V−</td><td>5</td><td>Ingresso + B</td></tr></tbody></table><p><strong>GND e V− sono diversi:</strong> con alimentazione ±15 V, GND è 0 V e V− è −15 V. I condensatori di bypass vicino all’integrato collegano le alimentazioni al riferimento comune.</p></section><section><h3>10. Generatore e oscilloscopio</h3><p>Il generatore porta il segnale al nodo IN e il ritorno al GND comune. Una sonda misura la differenza tra il puntale e la propria massa: CH1 e CH2 del disegno mostrano anche il nodo misurato. Mantieni corrispondenti attenuazione ×1/×10 e accoppiamento DC/AC nel software e sullo strumento.</p></section><section><h3>11. Usare la costruzione guidata</h3><p>Premi <strong>Costruzione guidata</strong>. Ogni Avanti mostra un pezzo o un collegamento: il passaggio corrente è nitido, il resto è sbiadito. I contrassegni numerati individuano i fori o i connettori da usare. <strong>Mostra i punti</strong> li riporta in vista; Indietro permette di rivedere il passaggio precedente. Pausa e Riprendi conservano il passo. Lo stato Montato o Controllato si registra separatamente. L’indice permette di scegliere un’operazione e filtrare per componente; puoi consultare liberamente il disegno e tornare al passo. Appunti, controlli e misure restano nel progetto.</p></section><section><h3>12. Controllare un collegamento dubbio</h3><p>A circuito spento, puoi verificare con il tester la continuità tra due fori dello stesso gruppo e l’isolamento dei gruppi vicini. Controlla anche le interruzioni delle barre reali. Un segnale sempre nullo può dipendere da un terminale nello stesso gruppo dell’altro; un’uscita bloccata richiede di ricontrollare alimentazione, massa e retroazione.</p></section></div><p class="bb-help-tip"><strong>Per montare:</strong> segui Componenti → Alimentazione → Generatore → Sonde. <strong>Banco intero</strong> e <strong>Primo piano basetta</strong> cambiano solo l’inquadratura, in qualunque passaggio.</p></div>`;
 document.body.append(helpDialog);
 helpDialog.addEventListener('click',event=>{if(event.target.closest('[data-bb-help-close]'))helpDialog.close();const choice=event.target.closest('[data-bb-help-case]');if(!choice)return;const examples={row:{holes:['a2','e2'],text:'a2 ed e2 sono collegati internamente: appartengono allo stesso gruppo da cinque, anche senza un filo.'},column:{holes:['a1','a2'],text:'a1 e a2 sono separati: la stessa lettera non collega due file diverse. Serve un ponticello.'},channel:{holes:['e2','f2'],text:'e2 e f2 sono separati dal canale centrale. Un componente tra questi fori collega due nodi distinti.'}},example=examples[choice.dataset.bbHelpCase];for(const b of helpDialog.querySelectorAll('[data-bb-help-case]'))b.setAttribute('aria-pressed',String(b===choice));for(const hole of helpDialog.querySelectorAll('[data-bb-help-hole]')){const selected=example.holes.includes(hole.dataset.bbHelpHole);hole.setAttribute('r',selected?'9':'6');hole.classList.toggle('bb-help-chosen',selected);}helpDialog.querySelector('[data-bb-help-answer]').textContent=example.text;});
 helpDialog.addEventListener('close',()=>root.querySelector('[data-bb-command="help"]').focus({preventScroll:true}));
 const checkDialog=document.createElement('dialog');checkDialog.className='bb-lab-dialog';checkDialog.setAttribute('aria-labelledby','bbLabTitle');
 checkDialog.innerHTML='<header><div><h2 id="bbLabTitle">Controllo al banco</h2><p>Stati e note sono conferme manuali del tuo montaggio.</p></div><div class="bb-lab-header-actions"><button data-bb-lab-export>Scarica scheda</button><button data-bb-lab-close aria-label="Chiudi controllo al banco">Chiudi ×</button></div></header><div class="bb-lab-tabs" role="group" aria-label="Schede del controllo al banco"><button data-bb-lab-tab="assembly" aria-pressed="true">Montaggio</button><button data-bb-lab-tab="measure" aria-pressed="false">Punti di misura</button></div><div class="bb-lab-filters"><label>Stato<select data-bb-lab-filter="status"><option value="">Tutti</option><option value="pending">Da completare o ricontrollare</option>'+Object.entries(A.statuses).map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select></label><label>Gruppo<select data-bb-lab-filter="phase"><option value="">Tutti i gruppi</option>'+LL.phases.map((l,i)=>'<option value="'+i+'">'+l+'</option>').join('')+'</select></label><label>Componente<select data-bb-lab-filter="part"></select></label><label>Cerca<input type="search" data-bb-lab-filter="search" placeholder="Componente, pin o foro"></label></div><p data-bb-lab-summary role="status"></p><p data-bb-lab-error role="alert"></p><div data-bb-lab-rows></div>';
 document.body.append(checkDialog);
 function labFilters(){return Object.fromEntries([...checkDialog.querySelectorAll('[data-bb-lab-filter]')].map(el=>[el.dataset.bbLabFilter,el.value]));}
 function renderChecks(){if(!model)return;const focused=document.activeElement,focusAttr=['data-bb-check-status','data-bb-check-note','data-bb-measure-save'].find(attr=>focused?.hasAttribute?.(attr)),focusKey=focusAttr&&focused.getAttribute(focusAttr);const filter=labFilters(),done=constructionPlan.filter(s=>construction.items?.[A.itemKey(s)]?.status==='checked').length;checkDialog.querySelector('[data-bb-lab-summary]').textContent=done+' / '+constructionPlan.length+' operazioni controllate';for(const el of checkDialog.querySelectorAll('[data-bb-lab-tab]'))el.setAttribute('aria-pressed',String(el.dataset.bbLabTab===labTab));for(const name of ['status','phase'])checkDialog.querySelector('[data-bb-lab-filter="'+name+'"]').closest('label').hidden=labTab==='measure';if(labTab==='measure'){benchReference||=LL.reference(model);checkDialog.querySelector('[data-bb-lab-rows]').innerHTML=LL.measurementRows(model,benchReference,construction,filter);}else checkDialog.querySelector('[data-bb-lab-rows]').innerHTML=LL.rows(model,constructionPlan,construction,filter);if(focusAttr){const next=[...checkDialog.querySelectorAll('['+focusAttr+']')].find(el=>el.getAttribute(focusAttr)===focusKey);next?.focus({preventScroll:true});}}
 function openChecks(){if(!model||model.empty){if(checkDialog.open)checkDialog.close();return;}if(!finishDraft())return;const select=checkDialog.querySelector('[data-bb-lab-filter="part"]'),selected=select.value;select.innerHTML='<option value="">'+(labTab==='measure'?'Punti principali':'Tutti i componenti')+'</option>'+(labTab==='measure'?'<option value="*">Tutti i punti</option>':'')+[...model.parts,...model.sources,{id:'PSU'},{id:'OSC'}].filter(c=>B.terminals(model,c.id).length).map(c=>'<option value="'+esc(c.id)+'">'+esc(c.id==='PSU'?'Alimentatore':c.id==='OSC'?'Oscilloscopio':c.id)+'</option>').join('');select.value=selected==='*'&&labTab!=='measure'?'':selected;renderChecks();if(!checkDialog.open){checkTrigger=document.activeElement;checkDialog.showModal();}checkDialog.querySelector('[data-bb-lab-close]').focus();}
 function inspectOperation(key){const step=constructionPlan.find(s=>A.itemKey(s)===key);if(!step)return;if(checkDialog.open)checkDialog.close();if(construction.active){construction.active=false;saveConstruction();}state.step=3;drawGeometry();choose(step.kind,step.id);root.querySelector('.bb-board-wrap').scrollIntoView({block:'start'});}
 function changeCheck(el){const key=el.dataset.bbCheckStatus||el.dataset.bbCheckNote,step=constructionPlan.find(s=>A.itemKey(s)===key);if(!step)return;const patch=el.hasAttribute('data-bb-check-status')?{status:el.value}: {note:el.value};if(patch.status==='checked')patch.stale=false;const next=A.setItem(construction,model,step,patch);if(saveConstruction(next))renderChecks();else if(el.hasAttribute('data-bb-check-status'))el.value=construction.items?.[key]?.status||'todo';}
 checkDialog.addEventListener('click',event=>{if(event.target.closest('[data-bb-lab-export]')){if(!model||!finishDraft())return;benchReference||=LL.reference(model);const title=(model.context.project?.name||model.original.name||'Circuit Lab')+' · '+model.context.key;window.circuitEditor.download(LL.report(model,constructionPlan,construction,{title,ref:benchReference}),'text/html;charset=utf-8','scheda-banco-'+model.context.key+'.html');return;}const tab=event.target.closest('[data-bb-lab-tab]');if(tab){labTab=tab.dataset.bbLabTab;openChecks();return;}const save=event.target.closest('[data-bb-measure-save]');if(save){saveMeasurement(save.dataset.bbMeasureSave);return;}const show=event.target.closest('[data-bb-measure-show]');if(show){if(construction.active){construction.inspect=true;state.step=3;drawGeometry();}checkDialog.close();choose('terminal',show.dataset.bbMeasureShow);state.measureRef=show.dataset.bbMeasureShow;updateSelection();requestAnimationFrame(()=>locateConstruction('.bb-inspection-layer [data-bb-build-point]'));return;}if(event.target.closest('[data-bb-lab-close]'))checkDialog.close();const button=event.target.closest('[data-bb-inspect]');if(button)inspectOperation(button.dataset.bbInspect);});
 checkDialog.addEventListener('change',event=>{const el=event.target;if(el.matches('[data-bb-lab-filter]'))renderChecks();else if(el.matches('[data-bb-check-status],[data-bb-check-note]'))changeCheck(el);});
 function saveMeasurement(key){const step=LL.measurementSteps(model).find(s=>A.itemKey(s)===key),input=[...checkDialog.querySelectorAll('[data-bb-measure-value]')].find(el=>el.dataset.bbMeasureValue===key),raw=input?.value.trim(),value=raw?Number(raw.replace(',','.')):NaN;const error=checkDialog.querySelector('[data-bb-lab-error]');if(!step||!Number.isFinite(value)||Math.abs(value)>1e12){error.textContent='Inserisci una misura valida in volt.';input?.focus();return;}benchReference||=LL.reference(model);const next=A.setItem(construction,model,step,{measured:{value,unit:'V',date:new Date().toISOString(),stamp:A.operationStamp(model,step),expected:LL.expected(model,step,benchReference)}});if(saveConstruction(next)){error.textContent='';renderChecks();}}
 checkDialog.addEventListener('input',event=>{if(event.target.matches('[data-bb-lab-filter="search"]'))renderChecks();});
 checkDialog.addEventListener('close',()=>{if(model)updateConstruction();if(checkTrigger&&root.contains(checkTrigger))checkTrigger.focus({preventScroll:true});checkTrigger=null;});
 const isFree=()=>Boolean(window.circuitEditor?.active),ownerKey=()=>isFree()?'free':'guided',enabled=()=>settings[ownerKey()],owner=()=>isFree()?window.circuitEditor:window.GuidedLab;
 const save=()=>{try{localStorage.setItem(STORAGE,JSON.stringify(settings));}catch{}};
 const scroller=()=>isFree()?$('.free-center'):$('#appLayout .workbench');
 function message(text,error=false){const el=root.querySelector('.bb-message');if(el.textContent!==text)el.textContent=text;el.classList.toggle('bb-error',error);el.hidden=!text;}
 function read(){
  if(isFree()){const original=M.clone(window.circuitEditor.doc);return{original,doc:original,params:null,key:'free'};}
  const project=window.GuidedLab.document(),params=project.circuits[L.CATALOG.find(c=>c.id===project.experiment).type],original=L.circuit(project);let doc=original;
  if(!original.benchSetup&&params.type==='rc'&&params.instrument!=='ideal')doc=M.example('rc',{...params,instrument:'ideal'});
  return{original,doc,params,project,key:project.experiment};
 }
 function mountingOptions(context,sectionsPerChip=window.OpampPinout.sectionsPerChip(context.params?.type,context.original.assemblyStudy?.sectionsPerChip)){const config=context.original.benchSetup?.config||context.params?.bench;return{sectionsPerChip,semiconductorType:L.semiconductor.is(context.params)?context.params.type:undefined,channels:config?.mode==='real'?config.channels:undefined,instrumentConfig:config,modelMode:config?.mode==='real'?'real':context.params?.instrument||'ideal'};}
 function updatePackageControls(){
  const control=root.querySelector('[data-bb-package-control]'),select=root.querySelector('[data-bb-package]'),available=Boolean(model&&!model.empty&&packageChoices.length>1);
  control.hidden=!available;select.disabled=!available;if(!available)return;
  const html=packageChoices.map(c=>`<option value="${c.sectionsPerChip}">${c.sectionsPerChip===1?'TL082 separati':'Sezioni A + B condivise'} · ${c.packages} ${c.packages===1?'integrato':'integrati'}</option>`).join('');if(select.innerHTML!==html)select.innerHTML=html;select.value=String(model.sectionsPerChip);
  const count=model.parts.filter(p=>p.type==='U').length;root.querySelector('[data-bb-package-summary]').textContent=count+' operazionali → '+model.packages.length+' TL082. Cambiano pin e cablaggio; la simulazione resta uguale.';
 }
 function setPackaging(sectionsPerChip){
  if(!model||packageChoices.length<2){updatePackageControls();return false;}
  if(!finishDraft()){updatePackageControls();return false;}
  try{
   if(!packageChoices.some(c=>c.sectionsPerChip===sectionsPerChip))throw Error('Montaggio TL082 non disponibile per questo circuito.');
   if(sectionsPerChip===model.sectionsPerChip){updatePackageControls();return true;}
   const context=read();if(context.doc.components.filter(c=>c.type==='U').length<2)throw Error('Questo circuito usa un solo operazionale.');
   B.create(context.doc,mountingOptions(context,sectionsPerChip));
   const original=isFree()?window.circuitEditor.doc:window.GuidedLab.document(),study=M.clone(original.assemblyStudy||{version:1,records:{}});study.sectionsPerChip=sectionsPerChip;A.validate(study);
   if(isFree()){const editor=window.circuitEditor,next=M.clone(editor.doc);next.assemblyStudy=study;M.parse(M.serialize(next));editor.doc=next;editor.persist();}else window.GuidedLab.updateStudies({assemblyStudy:study});
   state.ref=null;state.target=null;state.net=null;state.cable=null;modelKey='';refresh();return true;
  }catch(error){updatePackageControls();message(error.message,true);return false;}
 }
 function setMode(on){if(!finishDraft())return;settings[ownerKey()]=on;save();draftDirty=false;if(sourceDialog.open)sourceDialog.close();refresh();if(!on)requestAnimationFrame(()=>isFree()?window.circuitEditor.canvas.draw():window.GuidedLab.refreshSchematic());}
 function install(toolbar,freeToolbar){const group=document.createElement('div');group.className='bb-view-switch';group.setAttribute('role','group');group.setAttribute('aria-label','Schema o breadboard');group.innerHTML='<button data-bb-mode="schema" aria-pressed="true">Schema</button><button data-bb-mode="breadboard" aria-pressed="false">Breadboard</button>';group.addEventListener('click',e=>{const button=e.target.closest('[data-bb-mode]');if(!button)return;if(freeToolbar){if(window.circuitEditor.readFields()===false)return;window.circuitEditor.canvas.cancelGesture();window.circuitEditor.pending=null;window.circuitEditor.tool='select';}else if(window.GuidedLab.snapshot()===null)return;setMode(button.dataset.bbMode==='breadboard');});toolbar.prepend(group);}
 install($('.guided-view-tools'),false);install($('#freeWorkspace .free-canvas-toolbar')||$('#freeCanvas').closest('section').querySelector('div'),true);
 function refresh(){if(refreshing)return;refreshing=true;try{
   const free=isFree(),on=enabled();document.body.classList.toggle('breadboard-guided-active',on&&!free);document.body.classList.toggle('breadboard-free-active',on&&free);
   for(const group of document.querySelectorAll('.bb-view-switch')){
    const key=group.closest('#freeWorkspace')?'free':'guided';
    for(const button of group.querySelectorAll('button'))button.setAttribute('aria-pressed',String((button.dataset.bbMode==='breadboard')===settings[key]));
   }
   root.hidden=!on;if(!on){window.PhysicalBreadboardWorkbench?.suspend();if(checkDialog.open)checkDialog.close();schemaNavigation.interaction.deactivate();return;}const stage=free?$('#freeCanvas').closest('.free-canvas-wrap'):$('#schematicStage');if(root.nextSibling!==stage)stage.before(root);
   const context=read(),newContext=ownerKey()+':'+context.key,epoch=free?(window.circuitEditor.projectEpoch||0):(window.GuidedLab.projectEpoch?.()||0),contextChanged=newContext!==contextKey||epoch!==documentEpoch,config=context.original.benchSetup?.config||context.params?.bench;
   const key=JSON.stringify({sectionsPerChip:mountingOptions(context).sectionsPerChip,key:newContext,epoch,components:context.doc.components,wires:context.doc.wires,probes:context.doc.probes,settings:context.doc.settings,bench:context.doc.benchSetup,config});
   const changed=!model||key!==modelKey;
   if(contextChanged){if(checkDialog.open)checkDialog.close();state={part:null,net:null,cable:null,step:3};draftDirty=false;contextKey=newContext;documentEpoch=epoch;if(sourceDialog.open)sourceDialog.close();}
   if(changed){benchReference=null;construction={active:false,index:0};model=B.create(context.doc,mountingOptions(context));packageChoices=B.packagingOptions(model,mountingOptions(context));model.connections=R.connections(model);prepareInspection();modelKey=key;root.dataset.modelRevision=String(++modelRevision);}
   model.context=context;if(changed){constructionPlan=R.assemblySteps(model);construction=A.reconcile(A.restore(context.original.assemblyStudy,contextKey,A.signature(model),constructionPlan.length),model,constructionPlan.concat(LL.measurementSteps(model)));if(construction.active)state.step=constructionPlan[construction.index].phase;}
   if(state.part&&!model.parts.some(c=>c.id===state.part)&&!model.sources.some(c=>c.id===state.part)&&!['PSU','OSC'].includes(state.part))state.part=null;
   if(state.net&&!model.nets.some(n=>n.id===state.net)){state.net=null;state.cable=null;}
   if(changed){
    const sheet=root.querySelector('.bb-sheet-notes'),items=model.experiment?LL.mountingNotes(model):[];
    sheet.hidden=!items.length;
    sheet.innerHTML=items.length?'<summary>Montaggio e misure dalla scheda</summary><ul>'+items.map(note=>'<li>'+esc(note)+'</li>').join('')+'</ul>':'';
    if(contextChanged)sheet.open=false;
    if(contextChanged)schemaView=null;
    drawGeometry();renderLists();if(!draftDirty)renderProperties();if(contextChanged)scroller().scrollTop=0;}
   updateControls();updateSelection();
   updateMessage();updateConstruction();if(checkDialog.open&&changed)openChecks();window.PhysicalBreadboardWorkbench?.setContext({docKey:contextKey+':'+documentEpoch,reference:window.BreadboardLayout.reference(model),board:context.original.assemblyStudy?.records?.[contextKey]?.board,label:free?(context.original.name||'Circuito libero'):(L.CATALOG.find(c=>c.id===context.key)?.name||context.key)});
  }catch(error){window.PhysicalBreadboardWorkbench?.unavailable();if(checkDialog.open)checkDialog.close();model=null;modelKey='';packageChoices=[];updatePackageControls();root.querySelector('.bb-board-wrap').replaceChildren();root.querySelector('.bb-schema-content').replaceChildren();root.querySelector('.bb-property').replaceChildren();root.querySelector('.bb-net-list').replaceChildren();root.querySelector('.bb-part-list').replaceChildren();root.querySelector('[data-bb-command="export"]').disabled=true;root.querySelector('[data-bb-command="next"]').disabled=true;message(error.message,true);}finally{refreshing=false;}}
 function updateMessage(){if(!model)return;const issues=isFree()?M.diagnostics(model.doc):[];message(issues.length?issues[0].message:model.empty?'Aggiungi i componenti nello schema.':state.step<3?['Guida · solo componenti sulla basetta, senza cavi e strumenti.','Guida · componenti, alimentazione e collegamenti a massa.','Guida · alimentazione, generatore e percorso del segnale.'][state.step]:'',issues.length>0);}
 function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;refresh();});}
 function arrangeSchema(){
  const physical=window.PhysicalBreadboardWorkbench;
  if(physical?.active){root.classList.remove('bb-side-by-side');if(schemaWrap.parentElement!==physical.schemaSlot)physical.schemaSlot.append(schemaWrap);return;}
  if(physical&&schemaWrap.parentElement===physical.schemaSlot)schemaPosition.after(schemaWrap);
  const paired=settings.schema&&settings.sideBySide&&sideBySide.matches;
  root.classList.toggle('bb-side-by-side',paired);
  if(paired&&schemaWrap.parentElement===root)root.querySelector('.bb-board-panel').after(schemaWrap);
  else if(!paired&&schemaWrap.parentElement!==root)schemaPosition.after(schemaWrap);
 }
 sideBySide.addEventListener('change',()=>{arrangeSchema();if(enabled()){updateControls();requestAnimationFrame(()=>{applyZoom();applySchemaView();});}});
 function drawGeometry(center=false){if(!model)return;schemaNavigation.interaction.deactivate();const main=scroller(),y=main.scrollTop,wrap=root.querySelector('.bb-board-wrap'),x=wrap.scrollLeft,hadBoard=Boolean(wrap.querySelector('svg'));
  wrap.innerHTML=R.board(model,{step:state.step,pins:true,framing:settings.framing,compactLabels:true,locate:true});root.dataset.boardRevision=String(++boardRevision);
  const showSchema=settings.schema||Boolean(window.PhysicalBreadboardWorkbench?.active);
  arrangeSchema();schemaContent.innerHTML=showSchema?R.schematic(model):'';
  schemaBounds=schemaContent.querySelector('svg')?.getAttribute('viewBox').split(' ').map(Number)??null;
  root.querySelector('.bb-schema-wrap').hidden=!showSchema;
  for(const button of root.querySelectorAll('.bb-schema-toolbar button'))button.disabled=!schemaBounds;
  applyZoom(center||!hadBoard);applySchemaView();schemaNavigation.interaction.refresh();updateSelection();updateConstruction();if(hadBoard&&!center)wrap.scrollLeft=x;main.scrollTop=y;
 }
 function applyZoom(center=false){const wrap=root.querySelector('.bb-board-wrap'),svg=wrap.querySelector('svg');if(!svg)return;const ratio=wrap.scrollWidth?(wrap.scrollLeft+wrap.clientWidth/2)/wrap.scrollWidth:.5;svg.style.width=settings.zoom*100+'%';svg.style.minWidth=(construction.active&&!construction.inspect)||root.classList.contains('bb-side-by-side')?'0px':(matchMedia('(max-width:760px)').matches?640:760)*settings.zoom+'px';wrap.scrollLeft=Math.max(0,(center?0.5:ratio)*wrap.scrollWidth-wrap.clientWidth/2);root.querySelector('[data-bb-command="fit"]').textContent=Math.round(settings.zoom*100)+'%';}
 function schemaFrame(){
  if(!schemaBounds||!schemaContent.querySelector('svg'))return null;
  const {left,top,width,height}=schemaContent.getBoundingClientRect();if(width<=16||height<=16)return null;
  const [x,y,w,h]=schemaBounds,fitScale=Math.min((width-16)/w,(height-16)/h,4);
  return{width,height,cx:left+width/2,cy:top+height/2,minScale:Math.min(.1,fitScale),view:schemaView??{x:x+w/2,y:y+h/2,scale:fitScale}};
 }
 function applySchemaView(){
  const frame=schemaFrame();if(!frame)return;
  const {width,height,view:{x,y,scale}}=frame,w=width/scale,h=height/scale;
  schemaContent.querySelector('svg').setAttribute('viewBox',[x-w/2,y-h/2,w,h].join(' '));
  const readout=root.querySelector('[data-bb-schema-scale]'),label=Math.round(scale*100)+'%';
  if(readout.textContent!==label)readout.textContent=label;
 }
 function fitSchemaView(){schemaView=null;applySchemaView();}
 function schemaZoomStep(direction){
  const frame=schemaFrame();if(!frame)return;
  const {view,minScale}=frame;
  let scale=view.scale*1.2**direction;
  if(direction>0&&matchMedia('(max-width:760px)').matches&&view.scale<.6)scale=1;
  schemaView={...view,scale:Math.max(minScale,Math.min(4,scale))};applySchemaView();
 }
 function constructionCommand(name){
  if(!model||model.empty||!finishDraft())return;
  if(name==='build-start'){constructionPlan=R.assemblySteps(model);construction={...construction,active:true,guideStatus:'progress',index:Math.min(construction.index||0,constructionPlan.length-1),inspect:false};}
  else if(name==='build-stop')construction.active=false;
  else if(name==='build-restart'){construction={...construction,active:true,guideStatus:'progress',index:0,inspect:false};}
  else if(name==='build-back')construction.index=Math.max(0,construction.index-1);
  else if(name==='build-next'){if(construction.index===constructionPlan.length-1){construction.active=false;construction.guideStatus='complete';}else construction.index++;}
  construction.inspect=false;
  state={part:null,net:null,cable:null,step:construction.active?constructionPlan[construction.index].phase:3};drawGeometry();updateControls();renderProperties();saveConstruction();
  if(construction.active)requestAnimationFrame(()=>{locateConstruction();});
 }
 function locateConstruction(selector='.bb-build-markers [data-bb-build-point]'){if(selector.startsWith('.bb-build-markers'))frameOperation();const markers=[...root.querySelectorAll(selector)];if(!markers.length)return;if(matchMedia('(max-width:760px)').matches){markers[0].scrollIntoView({block:'center',inline:'center'});return;}const area=scroller(),guide=root.querySelector('.bb-guide'),rects=markers.map(el=>el.getBoundingClientRect()),min=Math.min(...rects.map(r=>r.top)),max=Math.max(...rects.map(r=>r.bottom)),sticky=window.getComputedStyle(guide).position==='sticky'?guide.getBoundingClientRect().height+12:0,top=area.getBoundingClientRect().top+sticky+20,available=Math.max(120,area.clientHeight-sticky-40);area.scrollTop+=(max-min>available?min:(min+max)/2-available/2)-top;const wrap=root.querySelector('.bb-board-wrap');if(wrap.scrollWidth>wrap.clientWidth){const left=Math.min(...rects.map(r=>r.left)),right=Math.max(...rects.map(r=>r.right));wrap.scrollLeft+=(left+right)/2-(wrap.getBoundingClientRect().left+wrap.clientWidth/2);}}
 function frameOperation(){if(!construction.active||construction.inspect)return;const svg=root.querySelector('.bb-board'),markers=root.querySelector('.bb-build-markers');try{const box=markers?.getBBox();if(!svg||!box||!(box.width>0&&box.height>0))return;svg.setAttribute('viewBox',[box.x-22,box.y-65,box.width+44,box.height+130].join(' '));svg.style.minWidth='0px';}catch{}}
 function saveConstruction(candidate=construction){if(!model?.context)return false;try{const original=isFree()?window.circuitEditor.doc:window.GuidedLab.document(),study=A.update(original.assemblyStudy,contextKey,A.signature(model),candidate);if(isFree()){const editor=window.circuitEditor,next=M.clone(editor.doc);next.assemblyStudy=study;M.parse(M.serialize(next));editor.doc=next;editor.persist();}else window.GuidedLab.updateStudies({assemblyStudy:study});construction=candidate;checkDialog.querySelector('[data-bb-lab-error]').textContent='';return true;}catch(e){message('Non salvato: '+e.message,true);checkDialog.querySelector('[data-bb-lab-error]').textContent='Non salvato: '+e.message;return false;}}
 function constructionMarkup(step,index,count){const action=step.kind==='part'?step.text:(step.kind==='wire'?'Ponticello '+step.id:'Collega il cavo')+' · '+step.endpoints.map(e=>e.label).join(' → ');return(construction.inspect?'<span class="bb-consulting">Consultazione libera · Torna al passo per continuare</span>':'')+'<span class="student-build-action"><b>'+esc((index+1)+' / '+count)+'</b> '+esc(action)+'</span><details class="bb-build-explanation"><summary>Funzione e dettagli del collegamento</summary><p>'+esc(step.purpose)+'</p><p>'+esc(LL.description(model,step))+'</p><small>Avanti cambia solo il passo consultato. Registra il montaggio con lo stato.</small></details>';}
 function renderBuildIndex(){const part=root.querySelector('[data-bb-build-part]'),previous=part.value,options='<option value="">Tutti i componenti</option>'+[...model.parts,...model.sources,{id:'PSU'},{id:'OSC'}].map(c=>'<option value="'+esc(c.id)+'">'+esc(c.id)+'</option>').join('');if(part.innerHTML!==options){part.innerHTML=options;part.value=previous;}const select=root.querySelector('[data-bb-build-jump]'),html=LL.phases.map((label,phase)=>'<optgroup label="'+label+'">'+constructionPlan.map((step,i)=>step.phase===phase&&(i===construction.index||LL.related(model,step,part.value))?'<option value="'+i+'">'+esc((i+1)+'. '+(step.kind==='part'?step.id:step.kind==='wire'?'Ponticello '+step.id:step.id))+'</option>':'').join('')+'</optgroup>').join('');if(select.innerHTML!==html)select.innerHTML=html;select.value=String(construction.index);}
 function updateConstruction(){
  const active=construction.active,step=constructionPlan[construction.index],shown=new Set(constructionPlan.slice(0,construction.index+1).map(s=>s.kind+':'+s.id));
  const start=root.querySelector('[data-bb-command="build-start"]'),completed=construction.guideStatus==='complete';
  root.querySelector('.bb-build-panel').hidden=!active;
  start.hidden=active||completed;start.disabled=model.empty;
  root.querySelector('[data-bb-command="build-stop"]').hidden=!active;
  start.textContent=construction.guideStatus==='progress'||construction.index>0?'Riprendi dal passo '+(construction.index+1):'Inizia montaggio';
  root.querySelector('[data-bb-command="build-check"]').hidden=active||!completed;
  root.querySelector('[data-bb-command="build-restart"]').hidden=!active&&!completed&&construction.guideStatus!=='progress'&&!construction.index;
  root.querySelector('[data-bb-command="next"]').hidden=active;
  for(const el of root.querySelectorAll('[data-bb-step]'))el.disabled=active;
  root.classList.toggle('bb-building',active&&!construction.inspect);
  root.querySelector('[data-bb-command="build-return"]').hidden=!construction.inspect;
  root.querySelector('[data-bb-command="build-next"]').hidden=Boolean(construction.inspect);
  const markers=root.querySelector('.bb-build-markers');if(markers)markers.innerHTML=active&&!construction.inspect?R.assemblyMarkers(model,step,settings.framing):'';
  for(const el of root.querySelectorAll('.bb-build-dim,.bb-build-current')){el.classList.remove('bb-build-dim','bb-build-current');el.style.opacity='';}
  if(!active)return;
  renderBuildIndex();const current=construction.items?.[A.itemKey(step)]||{status:'todo',note:''};root.querySelector('[data-bb-build-status]').value=current.status;const guideNote=root.querySelector('[data-bb-guide-note]');if(document.activeElement!==guideNote)guideNote.value=current.note;for(const el of root.querySelectorAll('[data-bb-checkpoint]'))el.checked=Boolean(construction.checks?.[el.dataset.bbCheckpoint]);
  root.querySelector('[data-bb-build-text]').innerHTML=constructionMarkup(step,construction.index,constructionPlan.length);
  const note=root.querySelector('[data-bb-build-note]');if(document.activeElement!==note)note.value=construction.note||'';
  root.querySelector('[data-bb-command="build-back"]').disabled=construction.index===0;root.querySelector('[data-bb-command="build-next"]').textContent=construction.index===constructionPlan.length-1?'Termina guida':'Avanti →';
  if(construction.inspect)return;
  for(const el of root.querySelectorAll('.bb-board .bb-instruments,.bb-board [data-bb-board]')){el.classList.add('bb-build-dim');el.style.opacity=el.dataset.bbBoard?'.45':'.18';}
  for(const el of root.querySelectorAll('.bb-board [data-bb-part],.bb-board [data-bb-cable],.bb-board [data-bb-cable-ref],.bb-board [data-bb-pin]')){
   const key=el.dataset.bbPart?'part:'+el.dataset.bbPart:el.dataset.bbPin?'part:'+el.dataset.bbPin.slice(0,el.dataset.bbPin.lastIndexOf(':')):el.dataset.bbCable||el.dataset.bbCableRef;
   el.style.display=shown.has(key)?'':'none';el.classList.toggle('bb-build-current',key===step.kind+':'+step.id);el.classList.toggle('bb-build-dim',key!==step.kind+':'+step.id);el.style.opacity=key===step.kind+':'+step.id?'1':'.18';
  }
  for(const el of root.querySelectorAll('.bb-part-list [data-bb-part]'))el.hidden=false;frameOperation();
 }
 function updateGuideOffset(){const guide=root.querySelector('.bb-guide');if(guide&&!root.hidden)root.style.setProperty('--bb-guide-height',Math.ceil(guide.getBoundingClientRect().height)+'px');}
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(updateGuideOffset).observe(root.querySelector('.bb-guide'));
 function renderLists(){root.querySelector('.bb-net-list').innerHTML=model.nets.filter(n=>n.refs.length).map(n=>`<button data-bb-net="${esc(n.id)}" aria-pressed="false" style="--bb-color:${n.color}"><i></i>${esc(n.name)}</button>`).join('');root.querySelector('.bb-part-list').innerHTML=[...model.parts,...model.sources].map(c=>`<button data-bb-part="${esc(c.id)}" aria-pressed="false" title="${esc(c.id)}" aria-label="${esc(c.auxiliary?(c.id.endsWith('+')?'C+ · bypass':'C− · bypass'):c.id)}"><strong>${esc(c.id)}</strong><small>${esc(({Rgain:'Retroazione · ',Ri:'Verso massa · ',Ufinal:'Stadio finale · ',Ubuf:'Buffer · ',Uout:'Buffer uscita · '}[c.id]||'')+(c.type==='V'?'Generatore':c.type==='U'?'Operazionale · TL082C · '+c.section:B.partLabel(c)||({R:'Resistenza',C:'Condensatore',L:'Induttore'}[c.type]||c.type)+' · '+window.LabModel.format(c.component.value,{R:'Ω',C:'F',L:'H'}[c.type])))}</small></button>`).join('')+['PSU','OSC'].filter(id=>B.terminals(model,id).length).map(id=>`<button data-bb-part="${id}" aria-pressed="false">${id==='PSU'?'Alimentatore':'Oscilloscopio'}</button>`).join('');}
 function updateControls(){if(!model)return;root.dataset.step=String(state.step);updatePackageControls();root.querySelector('[data-bb-command=pair]').setAttribute('aria-pressed',String(settings.schema&&settings.sideBySide&&sideBySide.matches));root.querySelector('[data-bb-command=board-closeup]').setAttribute('aria-pressed',String(settings.framing==='board'));for(const button of root.querySelectorAll('[data-bb-framing]'))button.setAttribute('aria-pressed',String(button.dataset.bbFraming===settings.framing));root.querySelector('[data-bb-guide-progress]').textContent='Passaggio '+(state.step+1)+' di 4 · '+['Componenti','Alimentazione','Generatore','Sonde'][state.step];requestAnimationFrame(updateGuideOffset);for(const button of root.querySelectorAll('.bb-part-list [data-bb-part]'))button.hidden=state.step===0&&Boolean(model.parts.find(c=>c.id===button.dataset.bbPart)?.auxiliary);root.classList.toggle('bb-show-tracks',settings.tracks);root.classList.toggle('bb-show-all-pins',settings.allPins);for(const view of ['signal','power','full'])root.querySelector('[data-bb-command="'+view+'-view"]').setAttribute('aria-pressed',String(settings.wiring===view));root.querySelector('[data-bb-command=power-view]').disabled=!model.powerCables?.size;for(const el of root.querySelectorAll('[data-bb-setting]'))el.checked=settings[el.dataset.bbSetting];for(const el of root.querySelectorAll('[data-bb-step]'))el.setAttribute('aria-pressed',String(Number(el.dataset.bbStep)===state.step));root.querySelector('[data-bb-command="next"]').disabled=model.empty||state.step===3;const caption=root.querySelector('[data-bb-guide-caption]');if(caption)caption.textContent=state.step===3?'Clicca un componente per seguire i suoi collegamenti.':'Montaggio · '+['Componenti','Alimentazioni e GND','Generatore','Sonde'][state.step];updateMessage();
  for(const name of ['undo','redo']){const button=root.querySelector('[data-bb-command="'+name+'"]');button.hidden=!isFree();button.disabled=isFree()?!(name==='undo'?window.circuitEditor.history:window.circuitEditor.future).length:true;}
  const preset=root.querySelector('[data-bb-preset]');preset.closest('label').hidden=isFree();if(!isFree()){const html='<option value="" disabled>Scegli una prova…</option>'+window.GuidedTrials.PRESETS[model.context.params.type].map(([key,label])=>`<option value="${key}">${esc(label)}</option>`).join('');if(preset.innerHTML!==html)preset.innerHTML=html;preset.value=model.context.project.guidedTrials?.[model.context.key]?.preset||'';}
  root.querySelector('[data-bb-command="export"]').disabled=model.empty;const field=root.querySelector('[data-bb-instruments]'),dcMeasurement=['diode-iv','mos-iv'].includes(model.experiment);
  field.closest('label').hidden=dcMeasurement;
  field.disabled=isFree()||dcMeasurement;
  root.querySelector('[data-bb-command="scope"]').hidden=dcMeasurement;
  const dcInstruments=root.querySelector('[data-bb-dc-instruments]');
  dcInstruments.hidden=!dcMeasurement;
  if(dcMeasurement)dcInstruments.textContent=model.experiment==='diode-iv'
   ?'Misura in continua con voltmetro e amperometro. La caratteristica usa i valori di tensione e corrente del modello.'
   :model.context.params.gateMeter?'Voltmetro da 10 MΩ sul gate incluso nel calcolo.':'Voltmetro sul gate: carico disattivato. Puoi includere 10 MΩ dalle impostazioni del circuito.';
  if(isFree())field.value=model.original.benchSetup?'custom':'ideal';else{const p=model.context.params,c=p.bench;field.value=c?.mode==='real'?(c.channels.every(ch=>ch.kind==='probe10')?'probe10':c.channels.every(ch=>ch.kind==='direct')?'direct':'custom'):p.type==='rc'&&p.instrument==='direct'?'direct':p.type==='rc'&&p.instrument==='probe'?'probe10':'ideal';}
  updateConstruction();
 }
 function prepareInspection(){
  model.terminals=B.terminalList(model);
  model.signalWires=new Set(model.wires.filter(w=>typeof w.node==='number'&&w.node!==-1).map(w=>w.id));
  const ground=model.terminals.find(t=>t.instrument&&t.node===-1);
  if(ground)for(const t of model.terminals.filter(t=>t.node===-1&&!t.auxiliary))for(const segment of B.trace(model,t.ref,ground.ref)?.segments||[])if(segment.kind==='wire')model.signalWires.add(segment.id);
  model.powerCables=new Set(model.connections.filter(c=>c.stage===1&&(c.kind==='contact'||c.kind==='wire'&&!model.signalWires.has(c.id))).map(c=>c.key));
  if(!model.powerCables.size&&settings.wiring==='power')settings.wiring='signal';

 }
 function replaceMarkup(host,html){const active=document.activeElement,inside=host.contains(active),key=inside&&['data-bb-terminal','data-bb-destination','data-bb-command'].find(key=>active.hasAttribute(key)),value=key&&active.getAttribute(key),editing=host.dataset.bbEditOwner===state.part&&host.querySelector('.bb-edit-part')?.open;host.innerHTML=html;if(editing&&host.querySelector('.bb-edit-part'))host.querySelector('.bb-edit-part').open=true;if(key)[...host.querySelectorAll('['+key+']')].find(el=>el.getAttribute(key)===value)?.focus({preventScroll:true});}
 const shortHole=h=>model.modules.length===1?h.split(':')[1]:h;
 function location(){
  const terminal=model.terminals.find(t=>t.ref===state.ref),ref=state.schematicRef||terminal?.schematicRef||terminal?.ref;
  const hole=Object.hasOwn(model.topology.nodes,ref)?model.pinHoles[ref]:null;
  if(!hole||terminal&&terminal.hole!==hole)return null;
  return{ref,hole,label:terminal?.label||ref,node:model.topology.nodes[ref]};
 }
 function pickSchematicRef(ref){
  const hole=model.pinHoles[ref];
  const terminal=model.terminals.find(t=>t.hole===hole&&(t.schematicRef===ref||t.ref===ref))
   ||model.terminals.find(t=>t.schematicRef&&t.hole===hole&&t.node===model.topology.nodes[ref]);
  if(terminal){choose('terminal',terminal.ref,ref);return;}
  const net=model.nets.find(n=>n.index===model.topology.nodes[ref]);
  if(net)selectNet(net.id,null,ref);
 }
 function pickHole(hole){
  const selected=location();if(selected?.hole===hole){pickSchematicRef(selected.ref);return;}
  const terminal=model.terminals.find(t=>t.hole===hole&&model.pinHoles[t.schematicRef||t.ref]===hole);
  const ref=terminal?.schematicRef||terminal?.ref||Object.keys(model.topology.nodes).find(ref=>model.pinHoles[ref]===hole);
  if(ref)pickSchematicRef(ref);
 }
 function revealSchema(){
  if(settings.schema)return;
  settings.schema=true;save();drawGeometry();updateControls();
 }
 function showLocation(view){
  if(window.PhysicalBreadboardWorkbench?.active){window.PhysicalBreadboardWorkbench.locateOnBoard();return;}
  if(!model||!finishDraft())return;
  const point=location();if(!point)return;
  if(view==='board'){
   const target=[...root.querySelectorAll('.bb-board [data-bb-hole]')].find(el=>el.dataset.bbHole===point.hole);
   target?.scrollIntoView({block:'center',inline:'center'});target?.focus({preventScroll:true});return;
  }
  revealSchema();
  focusSchema(point.ref);
 }
 function focusSchema(ref){
  const target=[...schemaContent.querySelectorAll('[data-bb-ref]')].find(el=>el.dataset.bbRef===ref);
  if(!target){schemaWrap.scrollIntoView({block:'start'});schemaViewport.focus({preventScroll:true});return;}
  const anchor=target?.querySelector('.bb-schema-terminal'),frame=schemaFrame();if(!anchor||!frame)return;
  schemaView={x:Number(anchor.getAttribute('cx')),y:Number(anchor.getAttribute('cy')),scale:Math.max(frame.view.scale,.9)};
  applySchemaView();schemaViewport.scrollIntoView({block:'center'});schemaNavigation.interaction.activate();target.focus({preventScroll:true});
 }
 function updatePhysicalLocation(){
  const editor=window.PhysicalBreadboardWorkbench;if(!editor?.active)return;
  const point=editor.location(),host=schemaWrap.querySelector('[data-bb-location="schema"]'),status=host.querySelector('span'),button=host.querySelector('button');
  host.hidden=!point;button.hidden=!point?.hole;
  const label=point?(point.hole?point.label+' · foro '+window.BreadboardLayout.short(point.hole):point.label+' · '+(point.target?'componente da inserire':'terminale senza un foro sulla basetta')):'';
  if(status.textContent!==label)status.textContent=label;
  for(const item of schemaContent.querySelectorAll('[data-bb-ref]')){
   const selected=item.dataset.bbRef===point?.ref;
   item.classList.toggle('bb-location-selected',selected);item.classList.toggle('bb-pin-context',selected);
   item.setAttribute('aria-pressed',String(selected));
  }
  for(const el of schemaContent.querySelectorAll('.bb-muted,.bb-part-selected'))el.classList.remove('bb-muted','bb-part-selected');
 }
 function selectionTrace(){return state.ref&&state.target?B.trace(model,state.ref,state.target):null;}
 function relatedCableKeys(trace){const keys=new Set(trace.segments.filter(s=>s.kind==='wire').map(s=>'wire:'+s.id));for(const t of [trace.from,trace.to])if(t.instrument)keys.add(t.part==='OSC'?'channel:'+t.ref.slice(4):'contact:'+t.ref);return keys;}
 function endpointMarks(trace,cable,point){
  const ends=trace?[trace.from,trace.to]:cable?[cable.a,cable.b]:point?[point]:[];
  return ends.map((end,i)=>{
   const node=end.node??cable?.node,exact=end.schematicRef||end.ref;
   const refs=Object.entries(model.pinHoles).filter(([ref,hole])=>hole===end.hole&&model.topology.nodes[ref]===node).map(([ref])=>ref);
   return {...end,letter:i?'B':'A',refs,primary:refs.includes(exact)?exact:refs[0]};
  });
 }
 function drawSchemaMarks(marks){
  const layer=schemaContent.querySelector('.bb-schema-markers');if(!layer)return;
  const nodes=[...schemaContent.querySelectorAll('[data-bb-ref]')];
  let html='';
  for(const mark of marks){
   if(!mark.primary)continue;
   const dot=nodes.find(el=>el.dataset.bbRef===mark.primary)?.querySelector('.bb-schema-terminal');
   if(dot)html+=endpointBadge(Number(dot.getAttribute('cx')),Number(dot.getAttribute('cy')),mark.letter,true);
  }
  if(layer.innerHTML!==html)layer.innerHTML=html;
 }
 function endpointBadge(x,y,letter,schema=false,side=1){
  const dx=(schema?14:11)*side,dy=schema?14:10,r=schema?10:7;
  return `<g class="bb-endpoint-mark" aria-hidden="true" pointer-events="none"><circle class="bb-endpoint-ring" cx="${x}" cy="${y}" r="${r}"/><circle class="bb-endpoint-token" cx="${x+dx}" cy="${y-dy}" r="${r}"/><text x="${x+dx}" y="${y-dy}" dy=".35em" text-anchor="middle" font-size="${schema?13:10}">${letter}</text></g>`;
 }
 function revealCounterpart(fromSchema){
  if(!root.classList.contains('bb-side-by-side'))return;
  if(fromSchema){
   const wrap=root.querySelector('.bb-board-wrap');
   const target=wrap.querySelector('.bb-location-selected')||wrap.querySelector('.bb-endpoint-mark')||wrap.querySelector('.bb-part-selected');
   if(!target)return;
   const box=target.getBoundingClientRect(),bounds=wrap.getBoundingClientRect();
   if(box.left<bounds.left+8||box.right>bounds.right-8)wrap.scrollLeft+=(box.left+box.right-bounds.left-bounds.right)/2;
   return;
  }
  const frame=schemaFrame(),target=schemaContent.querySelector('.bb-location-selected')||schemaContent.querySelector('.bb-part-selected');
  if(!target||!frame)return;
  const rect=target.getBoundingClientRect(),bounds=schemaContent.getBoundingClientRect();
  if(frame.view.scale>=.48&&rect.left>=bounds.left&&rect.right<=bounds.right&&rect.top>=bounds.top&&rect.bottom<=bounds.bottom)return;
  schemaView={x:frame.view.x+(rect.left+rect.width/2-frame.cx)/frame.view.scale,
   y:frame.view.y+(rect.top+rect.height/2-frame.cy)/frame.view.scale,scale:Math.max(frame.view.scale,.48)};
  applySchemaView();
 }
 function updateSelection(){if(!model)return;
  const net=model.nets.find(n=>n.id===state.net),part=model.parts.find(c=>c.id===state.part),terms=model.terminals.filter(t=>t.part===state.part),trace=selectionTrace(),cable=model.connections.find(c=>c.key===state.cable);
  const point=location(),paired=root.classList.contains('bb-side-by-side'),marks=paired?endpointMarks(trace,cable,point):[];
  const schematicPart=state.schematicPart||(state.part==='IC1'&&point?point.ref.split(':')[0]:state.part);
  const specific=Boolean(net||trace);

  const nodes=new Set(net?[net.index]:terms.map(t=>t.node)),focused=state.step!==0&&nodes.size>0,keys=trace?relatedCableKeys(trace):null,groups=trace?new Set(trace.segments.filter(s=>s.kind==='strip').map(s=>s.group)):null;
  for(const el of root.querySelectorAll('[data-bb-node]')){
   const related=[...nodes].some(n=>String(n)===el.dataset.bbNode),key=el.dataset.bbCable||el.dataset.bbCableRef,connection=key&&model.connections.find(c=>c.key===key);
   const auxiliary=connection&&(connection.kind==='wire'?!model.signalWires.has(connection.id):typeof connection.node==='string'||connection.id.startsWith('PSU:'));
   const visible=cable&&!trace&&key?key===state.cable:trace?(key?keys.has(key):el.dataset.bbStrip?groups.has(el.dataset.bbStrip):related):focused?related:true;
   if(key){
    const power=model.powerCables.has(key);
    const matches=settings.wiring==='full'||(settings.wiring==='power'?power:!power);
    el.classList.toggle('bb-cable-filtered',(!construction.active||construction.inspect)&&(!(focused&&specific&&visible)&&!matches||focused&&specific&&state.isolate&&!visible));
   }
   el.classList.toggle('bb-muted',Boolean(focused&&!visible));el.classList.toggle('bb-later-step',Boolean(!focused&&connection&&connection.stage>state.step));el.classList.toggle('bb-context-muted',Boolean(!focused&&state.step===3&&settings.wiring==='signal'&&auxiliary));el.classList.toggle('bb-net-focus',Boolean(visible&&focused&&!trace));
   if(el.dataset.bbCableRef)el.classList.toggle('bb-endpoint-selected',trace?keys.has(key):key===state.cable);
   if(el.dataset.bbCable){el.classList.toggle('bb-cable-emphasis',Boolean(focused&&specific&&visible&&(!cable||key===state.cable)));el.classList.toggle('bb-cable-selected',trace?keys.has(key):key===state.cable);el.classList.toggle('bb-related',Boolean(cable&&related&&key!==state.cable));}
  }
  for(const el of root.querySelectorAll('.bb-board [data-bb-part]')){const c=model.parts.find(c=>c.id===el.dataset.bbPart),own=model.terminals.filter(t=>t.part===c?.id),selected=el.dataset.bbPart===state.part,related=trace?[trace.from.part,trace.to.part].includes(c?.id):own.some(t=>nodes.has(t.node));el.classList.toggle('bb-part-selected',selected);el.classList.toggle('bb-muted',Boolean(focused&&!selected&&!related));el.classList.toggle('bb-part-context',Boolean(focused&&!selected&&related));el.classList.toggle('bb-context-muted',Boolean(!focused&&state.step===3&&settings.wiring==='signal'&&c?.auxiliary));}
  for(const el of root.querySelectorAll('.bb-board [data-bb-pin]')){const at=el.dataset.bbPin.lastIndexOf(':'),pin=model.devicePins.find(p=>p.component===el.dataset.bbPin.slice(0,at)&&p.number===Number(el.dataset.bbPin.slice(at+1)));el.classList.toggle('bb-muted',Boolean(focused&&pin&&!nodes.has(pin.node)));el.classList.toggle('bb-pin-context',Boolean(pin&&(state.ref||point?point?.hole===pin.hole:pin.component===state.part)));}
  for(const el of root.querySelectorAll('.bb-schema [data-bb-net]')){
   const n=model.nets.find(n=>n.id===el.dataset.bbNet),selected=focused&&nodes.has(n?.index);
   el.classList.toggle('bb-muted',Boolean(focused&&!selected));
   el.classList.toggle('bb-schematic-net-focus',Boolean(specific&&selected));
   el.setAttribute('aria-pressed',String(n?.id===state.net));
  }
  for(const el of root.querySelectorAll('.bb-schema [data-bb-part]')){
   const id=el.dataset.bbPart;
   const selected=id===schematicPart||schematicPart==='IC1'&&model.doc.components.some(part=>part.id===id&&part.type==='M');
   el.classList.toggle('bb-part-selected',selected);
   el.setAttribute('aria-pressed',String(selected));
  }
  for(const el of root.querySelectorAll('.bb-board [data-bb-hole]')){
   const selected=el.dataset.bbHole===point?.hole||marks.some(mark=>mark.hole===el.dataset.bbHole);
   el.classList.toggle('bb-location-selected',selected);
   el.setAttribute('aria-pressed',String(selected));
  }
  for(const el of root.querySelectorAll('.bb-schema [data-bb-ref]')){
   const ref=el.dataset.bbRef,selected=ref===point?.ref||marks.some(mark=>mark.refs.includes(ref));
   el.classList.toggle('bb-location-selected',selected);
   el.setAttribute('aria-pressed',String(selected));
   el.classList.toggle('bb-pin-context',selected||!point&&(ref.split(':')[0]===state.part||terms.some(t=>t.schematicRef===ref)));
  }
  for(const host of root.querySelectorAll('[data-bb-location]')){
   host.hidden=!point;if(!point)continue;
   host.querySelector('button').hidden=false;
   const label=point.label+' · foro '+shortHole(point.hole),caption=host.querySelector('span');
   if(caption.textContent!==label)caption.textContent=label;
  }
  for(const el of root.querySelectorAll('.bb-part-list [data-bb-part]'))el.setAttribute('aria-pressed',String(el.dataset.bbPart===state.part));
  for(const el of root.querySelectorAll('.bb-net-list [data-bb-net]'))el.setAttribute('aria-pressed',String(el.dataset.bbNet===state.net));
  const rows=new Set((point?[point.hole]:terms.map(t=>t.hole)).map(hole=>hole.split(':')[0]+':'+hole.match(/(?:[a-j]|\.)(\d+)$/)?.[1]));
  for(const row of root.querySelectorAll('[data-bb-row]'))row.classList.toggle('bb-row-active',rows.has(row.dataset.bbRow));
  const strip=root.querySelector('.bb-connection-strip');strip.style.setProperty('--bb-color',cable?.color||net?.color||'#66816b');
  root.classList.toggle('bb-isolate',Boolean(state.isolate));
  const clear=(focused&&specific?'<button data-bb-command="isolate" aria-pressed="'+Boolean(state.isolate)+'">Solo selezione</button>':'')+'<button class="bb-jump-details" data-bb-command="show-connections">Dettagli ↓</button><button data-bb-command="clear">Deseleziona</button>';
  const describeCableEnd=end=>esc(end.hole?end.label.replace(end.hole,shortHole(end.hole)):end.label);
  const badge=letter=>paired?`<b class="bb-strip-token">${letter}</b>`:'';
  const describeTerminal=t=>esc(t.label)+(t.hole?' · '+esc(shortHole(t.hole)):'');

  const html=trace?`<span>${badge('A')}${describeTerminal(trace.from)}</span><b>→</b><span>${badge('B')}${describeTerminal(trace.to)}</span>${clear}`:
   cable?`<span>${badge('A')}${describeCableEnd(cable.a)}</span><b>→</b><span>${badge('B')}${describeCableEnd(cable.b)}</span>${clear}`:
   point?`<span>${badge('A')}${describeTerminal(point)}</span>${clear}`:
   state.part?`<strong>${esc(state.schematicPart?state.schematicPart+' · '+state.part:state.part)}</strong><span>Scegli un terminale per seguirne i collegamenti.</span>${clear}`:
   net?`<span><i></i>Rete ${esc(net.name)}</span>${clear}`:'<span>Seleziona un componente, un foro o un cavo.</span>';
  if(strip.innerHTML!==html)replaceMarkup(strip,html);
  drawInspection(trace,terms,marks);
  drawSchemaMarks(marks);
  updatePhysicalLocation();
 }
 function drawInspection(trace,terms,marks){const layer=root.querySelector('.bb-inspection-layer');if(!layer)return;const point=R.geometry(model).point,parts=[];
  if(trace&&state.step!==0)for(const s of trace.segments){const route=s.kind==='strip'?[point(s.a),point(s.b)]:model.connections.find(c=>c.key==='wire:'+s.id)?.route;if(!route)continue;const d=route.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' ');parts.push(`<path d="${d}" fill="none" stroke="#fffef6" stroke-width="9"/><path class="bb-trace-segment" data-bb-trace-kind="${s.kind}" d="${d}" fill="none" stroke="${trace.from.color}" stroke-width="4" ${s.kind==='strip'?'stroke-dasharray="3 3"':''}/>`);}
  if(trace&&state.step!==0){const at=point(trace.to.hole);parts.push(`<circle class="bb-trace-destination" cx="${at.x}" cy="${at.y}" r="6" fill="${trace.to.color}" stroke="#fffef6" stroke-width="2"/>`);}
  for(const t of terms){const at=point(t.hole),active=!state.ref||state.ref===t.ref,label=t.number||marks.some(mark=>mark.hole===t.hole)?'':t.name;parts.push(`<g class="bb-terminal-hit${active?' bb-terminal-active':''}" data-bb-terminal="${esc(t.ref)}" role="button" tabindex="0" aria-label="${esc(t.label+' · '+shortHole(t.hole)+' · '+t.network)}"><title>${esc(t.label+' · '+t.hole)}</title><circle cx="${at.x}" cy="${at.y}" r="11" fill="transparent"/><circle cx="${at.x}" cy="${at.y}" r="${active?6:4}" fill="${t.color}" stroke="#fffef6" stroke-width="2"/>${label?`<rect x="${at.x-25}" y="${at.y-9}" width="17" height="18" rx="4" fill="${t.color}"/><text x="${at.x-16.5}" y="${at.y+4}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${esc(label)}</text>`:''}</g>`);}
  if(trace&&state.step!==0)for(const segment of trace.segments.filter(s=>s.kind==='wire')){const route=model.connections.find(c=>c.key==='wire:'+segment.id)?.route;if(route){const at=route[1];parts.push(`<text x="${at.x+8}" y="${at.y-6}" fill="${trace.from.color}" font-size="12" font-weight="700" paint-order="stroke" stroke="#fffef6" stroke-width="4">${esc(segment.id)}</text>`);}}
  if(state.measureRef){const step=LL.measurementSteps(model).find(s=>s.id===state.measureRef);if(step)parts.push(R.assemblyMarkers(model,step,settings.framing));}
  const positions=marks.map(mark=>mark.point||(mark.hole?point(mark.hole):null));
  for(const [i,at] of positions.entries()){
   const other=positions[1-i];
   if(at)parts.push(endpointBadge(at.x,at.y,marks[i].letter,false,other&&other.x>at.x?-1:1));
  }
  const html=parts.join('');if(layer.innerHTML!==html)replaceMarkup(layer,html);
 }
 function terminalCards(c){const terms=B.terminals(model,c.id);return '<div class="bb-terminal-list">'+terms.map(t=>{
  const active=state.ref===t.ref,trace=active?selectionTrace():null,targets=t.targets;
  const destinations=targets.map(other=>`<button data-bb-destination="${esc(t.ref+'|'+other.ref)}" aria-pressed="${state.target===other.ref&&active}" title="Mostra il collegamento con ${esc(other.label)}">${esc(other.label)} <span>${esc(shortHole(other.hole))}</span></button>`).join('');
  const jumpers=trace?.segments.filter(s=>s.kind==='wire').length??0;
  const route=jumpers?'Percorso fisico · '+jumpers+(jumpers===1?' ponticello':' ponticelli'):
   trace?.from.instrument||trace?.to.instrument?'Collegamenti degli strumenti · nessun ponticello':
   trace?.from.hole===trace?.to.hole?'Stesso foro · nessun ponticello':'Contatto interno · nessun ponticello';
  const steps=trace?'<details class="bb-route-details"><summary>'+route+'</summary><ol class="bb-route-steps">'+trace.segments.map(s=>`<li>${esc(shortHole(s.a))} → ${esc(shortHole(s.b))}<small>${s.kind==='strip'?'Contatto interno · nessun filo da aggiungere':'Ponticello '+esc(s.id)}</small></li>`).join('')+'</ol></details>':'';
  return `<section class="bb-terminal-card${active?' bb-terminal-chosen':''}" style="--bb-color:${t.color}"><button class="bb-terminal-heading" data-bb-terminal="${esc(t.ref)}" aria-pressed="${active}"><b>${esc(t.number?'Pin '+t.number:t.name)}</b><code>${esc(shortHole(t.hole))}</code><span>${esc(t.number?t.name:t.network)}</span></button><p class="bb-terminal-summary">${targets.length?'Collegato a '+targets.slice(0,3).map(other=>esc(other.label)).join('; ')+(targets.length>3?'; altri '+(targets.length-3)+' terminali sulla stessa rete.':'.'):'Nessun altro terminale.'}</p><details class="bb-target-details"${active?' open':''}><summary>Segui fino a…</summary><div class="bb-destinations">${destinations||'<small>Nessun altro terminale.</small>'}</div></details>${steps}</section>`;
 }).join('')+'</div><button data-bb-measure-part="'+esc(c.id)+'">Punti di misura di '+esc(c.id)+'</button>';}
 function finishDraft(){return(!draftDirty||applyChanges(root.querySelector('.bb-property'),state.part))&&window.PhysicalBreadboardWorkbench?.prepare()!==false;}
 function input(label,key,value,unit='',factor=1){return`<label>${esc(label)}<div class="bb-input-unit"><input data-bb-field="${esc(key)}" data-factor="${factor}" type="text" inputmode="decimal" value="${window.StudentTools.displayQuantity(value/factor,10)}" aria-label="${esc(label)}"><span>${esc(unit)}</span></div></label>`;}
 function select(label,key,value,items){return`<label>${esc(label)}<select data-bb-field="${esc(key)}" data-bb-initial="${esc(value)}">${items.map(([v,label])=>`<option value="${v}"${value===v?' selected':''}>${esc(label)}</option>`).join('')}</select></label>`;}
 function logicalSource(id){const p=model.context.params;if(!p)return null;const i=model.sources.findIndex(s=>s.id===id);if(id==='Vbias')return{prefix:'wave2',wave:p.wave2,disabled:false};if(p.type==='difference'&&p.drive!=='independent')return{prefix:'wave1',wave:p.wave1,disabled:p.drive==='v1'&&i===1||p.drive==='v2'&&i===0,differential:p.drive==='differential'};return{prefix:'wave'+(i+1),wave:p['wave'+(i+1)],disabled:false};}
 function renderProperties(){const host=root.querySelector('.bb-property');if(!model||model.empty){host.innerHTML='';return;}const c=model.parts.find(c=>c.id===state.part)||model.sources.find(c=>c.id===state.part);
  const browser=root.querySelector('.bb-part-browser'),selection=state.part||state.net||'';
  if(host.dataset.bbSelection!==selection){
   host.dataset.bbSelection=selection;
   const focusInList=browser.contains(document.activeElement);
   browser.open=!selection;
   if(focusInList&&selection)host.focus({preventScroll:true});
  }
  const show=html=>{replaceMarkup(host,html);host.dataset.bbEditOwner=c?.id||'';};
  if(c){const part=c.component||c;let html='<button class="bb-jump-board" data-bb-command="show-board">↑ Banco</button><button class="bb-clear-selection" data-bb-command="clear" aria-label="Deseleziona componente">×</button><h3>'+esc(c.auxiliary?(c.id.endsWith('+')?'C+':'C−'):state.schematicPart?state.schematicPart+' · '+c.id:c.id)+(c.type==='U'?' · TL082C':B.partLabel(c)?' · '+B.partLabel(c):'')+'</h3>';
   if(c.type==='V'){html+=terminalCards(c)+'<p>Modifica il canale direttamente sul generatore.</p><button data-bb-source="'+esc(c.id)+'">Modifica canale</button>';show(html);return;}
   if(c.type==='U'&&model.sectionsPerChip===2){
    html+=`<p><strong>${esc(c.packageId)} · Sezione ${esc(c.section)}</strong></p>`;
    if(c.section==='B'){
     const {positive,negative}=window.OpampPinout.supply;
     html+=`<div class="pinout-supply"><strong>Alimentazione condivisa</strong><span>V+ <b>pin ${positive}</b></span><span>V− <b>pin ${negative}</b></span></div>`;
    }
   }
   html+=terminalCards(c);
   if(!c.auxiliary&&['R','C','L','U'].includes(c.type)){html+='<details class="bb-edit-part"><summary>'+esc(c.type==='U'?'Modello e alimentazione':'Valore · '+R.fmt(part.value,{R:'Ω',C:'F',L:'H'}[c.type]))+'</summary>';
    if(['R','C','L'].includes(c.type))html+=input('Valore','value',part.value,c.type==='R'?'kΩ':c.type==='C'?(c.polarized?'µF':'nF'):'mH',c.type==='R'?1e3:c.type==='C'?(c.polarized?1e-6:1e-9):1e-3);
    if(c.type==='U'){const kind=model.context.params?.opamp||part.model,q=M.physical(part);html+=select('Modello',isFree()?'model':'opamp',kind,[['ideal','Ideale'],['limited','Banda e saturazione'],['physical','Fisico semplificato']])+(kind==='physical'?input('V+','positive',q.positive,'V')+input('V−','negative',q.negative,'V'):input('Alimentazione ±','rail',part.rail,'V'));}
    html+='</details>';
   }
   show(html+'<p class="bb-field-error" role="alert"></p>');return;
  }
  if(['PSU','OSC'].includes(state.part)){show('<h3>'+esc(state.part==='PSU'?'Alimentatore':'Oscilloscopio')+'</h3>'+terminalCards({id:state.part})+(state.part==='PSU'?(model.dcSources||[]).filter(v=>!v.physicalOnly).map(v=>'<button data-bb-source="'+esc(v.id)+'">Imposta '+esc(v.label)+'</button>').join(''):''));return;}
  if(state.net){
   const n=model.nets.find(n=>n.id===state.net),wire=model.connections.find(c=>c.key===state.cable);
   const name=wire?.kind==='wire'?'Ponticello '+wire.id+' · '+n.name:n.name;
   const content=wire?`<dl class="bb-endpoints"><dt>Da</dt><dd>${esc(wire.a.label)}</dd><dt>A</dt><dd>${esc(wire.b.label)}</dd></dl>
    <button data-bb-command="whole-net">Mostra rete intera</button>`:
    '<div class="bb-destinations">'+model.terminals.filter(t=>t.net===n.id).map(t=>`<button data-bb-terminal="${esc(t.ref)}">${esc(t.label)} <code>${esc(shortHole(t.hole))}</code></button>`).join('')+'</div>';
   show('<h3>'+esc(name)+'</h3>'+content);return;
  }
  host.innerHTML=''+(model.context.params?.type==='difference'?select('Ingressi','drive',model.context.params.drive,[['independent','CH1 e CH2 indipendenti'],['v1','V1 attivo · V2 a massa'],['v2','V2 attivo · V1 a massa'],['common','Modo comune'],['differential','Differenziale']])+'<button data-bb-command="apply-drive">Applica</button>':'');
 }
 function dcParameter(id){return id==='VDD'?(model.experiment==='mos-iv'?'drainBias':'VDD'):id==='VG'?'gateBias':id==='V2'?'wave2.level':'wave1.level';}
 function editFields(id){
  const dc=model.dcSources?.find(c=>c.id===id);
  if(dc)return input(dc.label,dcParameter(id),dc.wave.level,'V');
  const source=model.sources.find(c=>c.id===id),part=model.parts.find(c=>c.id===id);if(!source){const c=part.component,q=M.physical(c);return c.model==='physical'?input('V+','positive',q.positive,'V')+input('V−','negative',q.negative,'V'):input('Alimentazione ±','rail',c.rail,'V');}
  const logical=logicalSource(id),wave=logical?.wave||source.wave,prefix=logical?'':'wave.';
  if(logical?.disabled)return'<p>Questo ingresso è collegato a massa dal pilotaggio attuale.</p>'+select('Ingressi','drive',model.context.params.drive,[['independent','CH1 e CH2 indipendenti'],['v1','V1 attivo · V2 a massa'],['v2','V2 attivo · V1 a massa'],['common','Modo comune'],['differential','Differenziale']]);
  if(id==='Vbias'&&logical)return '<p>Riferimento DC per il bias dello stadio finale.</p>'+input('Riferimento DC','level',wave.level,'V');
  const kinds=[['sine','Sinusoide'],['square','Quadra'],['triangle','Triangolare'],['dc','Continua'],...(model.context.params?.type==='rc'?[['cycle','Carica/scarica'],['charge','Carica'],['discharge','Scarica']]:[]),...(!logical?[['step','Gradino'],['pulse','Impulso']]:L.isRadiation(model.context.params)?[['pulse','Impulso']]:[])];if(!kinds.some(([v])=>v===wave.kind))kinds.push([wave.kind,wave.kind.toUpperCase()]);const f=wave.frequency>=1e6?1e6:wave.frequency>=1e3?1e3:1;
  return select('Forma',prefix+'kind',wave.kind,kinds)+'<div class="bb-periodic">'+input(logical?.differential?'Ampiezza V₂−V₁':'Ampiezza',prefix+'vpp',wave.vpp,'Vpp')+input('Frequenza',prefix+'frequency',wave.frequency,f===1?'Hz':f===1e3?'kHz':'MHz',f)+input('Offset',prefix+'offset',wave.offset,'V')+'<details><summary>Fase e duty cycle</summary>'+input('Fase',prefix+'phase',wave.phase,'°')+'<div class="bb-square">'+input('Duty cycle',prefix+'duty',wave.duty,'%')+'</div></details></div><div class="bb-level">'+input('Livello',prefix+'level',wave.level??0,'V')+'</div><div class="bb-pulse">'+input('Riposo',prefix+'low',wave.low??0,'V')+input('Durata T',prefix+'width',wave.width??5e-6,'µs',1e-6)+input('Periodo',prefix+'period',wave.period??.005,'ms',1e-3)+input('Ritardo',prefix+'delay',wave.delay??0,'µs',1e-6)+'</div>';
 }
 function waveVisibility(){const form=sourceDialog.querySelector('form'),kind=form?.querySelector('select[data-bb-field$="kind"]')?.value;if(!kind)return;const periodic=['sine','square','triangle'].includes(kind);for(const[group,on]of [['.bb-periodic',periodic],['.bb-level',!periodic],['.bb-square',kind==='square'],['.bb-pulse',kind==='pulse']]){const el=form.querySelector(group);if(el){el.hidden=!on;for(const input of el.querySelectorAll('input'))input.disabled=!on;}}}
 function openSource(id,field=null){const source=model?.sources.find(c=>c.id===id),dc=model?.dcSources?.find(c=>c.id===id),part=model?.parts.find(c=>c.id===id);if(!source&&!dc&&part?.type!=='U')return;draftDirty=false;state.part=dc?'PSU':id;state.ref=null;state.target=null;state.net=null;state.cable=null;updateSelection();renderProperties();const channel=model.sources.findIndex(c=>c.id===id)+1,title=source?'Generatore · CH'+channel+' · '+id:'Alimentatore · '+(dc?.label||id);
  sourceTarget={id,context:contextKey,modelKey,field,owner:ownerKey()};sourceDialog.innerHTML=`<form novalidate><div class="bb-dialog-heading"><h2 id="bbSourceTitle">${esc(title)}</h2><button type="button" data-bb-cancel aria-label="Chiudi generatore">×</button></div><div class="bb-source-fields">${editFields(id)}</div><p class="bb-field-error" role="alert"></p><div class="bb-dialog-actions"><button type="button" data-bb-cancel>Annulla</button><button type="submit" class="bb-primary">Applica</button></div></form>`;sourceDialog.style.setProperty('--bb-channel-color',source?(channel===1?B.palette.input:B.palette.input2):B.palette.positive);waveVisibility();
  if(!sourceDialog.open)sourceDialog.showModal();const desired=[...sourceDialog.querySelectorAll('input[data-bb-field]')].find(el=>!el.disabled&&(el.dataset.bbField===field||el.dataset.bbField==='wave.'+field))||sourceDialog.querySelector('input:not(:disabled)')||sourceDialog.querySelector('select');desired?.focus({preventScroll:true});desired?.select?.();
 }
 function commitChanges(updates,id,driveOnly=false){
  if(isFree()){const editor=window.circuitEditor;if(!editor.readFields())throw Error(editor.fieldError||'Correggi il valore nello schema.');if(!editor.change(doc=>{const c=doc.components.find(c=>c.id===id);if(!c)throw Error('Componente non disponibile.');for(const[key,value]of Object.entries(updates)){if(key.startsWith('wave.'))c.wave[key.slice(5)]=value;else c[key]=value;}}))throw Error(editor.fieldError||'Valore non valido.');}
   else{const p=model.context.params,c=model.parts.find(c=>c.id===id)||model.sources.find(c=>c.id===id),patch={};for(const[key,value]of Object.entries(updates)){if(driveOnly||key==='drive'||model.dcSources?.some(v=>v.id===id))patch[key]=value;else if(c?.type==='V')patch[logicalSource(c.id).prefix+'.'+key]=value;else if(c?.type==='U')patch[key]=value;else patch[p.type==='rc'?(c.id==='R1'?'R':'C'):c.id==='RG'&&L.semiconductor.is(p)?'gateR':c.id]=value;}if(!window.GuidedLab.editBreadboard(patch))throw Error('Controlla il valore indicato.');}
   draftDirty=false;refresh();renderProperties();return true;
 }
 function applyChanges(form,id,driveOnly=false){try{const updates={};for(const el of form.querySelectorAll('[data-bb-field]')){if(el.disabled||el.tagName==='SELECT'&&el.value===el.dataset.bbInitial||el.tagName!=='SELECT'&&el.value===el.defaultValue)continue;const value=el.tagName==='SELECT'?el.value:globalThis.StudentTools?globalThis.StudentTools.readQuantity(el):el.value.trim()===''?NaN:Number(el.value)*Number(el.dataset.factor||1);if(typeof value==='number'&&!Number.isFinite(value))throw Error('Inserisci un numero valido.');if(el.dataset.bbField.endsWith('frequency')&&value<=0)throw Error('La frequenza deve essere maggiore di zero.');if(el.dataset.bbField.endsWith('vpp')&&value<0)throw Error('L’ampiezza non può essere negativa.');updates[el.dataset.bbField]=value;}
   if(!Object.keys(updates).length){draftDirty=false;const error=form.querySelector('.bb-field-error');if(error)error.textContent='';return true;}
   return commitChanges(updates,id,driveOnly);
  }catch(error){const target=form.querySelector('.bb-field-error');if(target)target.textContent=error.message;else message(error.message,true);return false;}}
 function setStep(step){
  if(!model||!Number.isInteger(step)||step<0||step>3||!finishDraft())return false;
  state.step=step;state.ref=null;state.target=null;state.net=null;state.cable=null;state.schematicRef=null;
  if(state.part){const part=model.parts.find(c=>c.id===state.part),minimum=part?(part.auxiliary?1:0):2;if(step<minimum)state.part=null;}
  if(sourceDialog.open)sourceDialog.close();drawGeometry();updateControls();updateSelection();renderProperties();return true;
 }
 function setFraming(mode){
  if(!model||!['bench','board'].includes(mode))return false;
  if(construction.active){construction.inspect=true;state.step=3;}settings.framing=mode;save();drawGeometry(true);updateControls();return true;
 }
 function selectNet(id,cable=null,schematicRef=null){draftDirty=false;state.schematicPart=null;state.ref=null;state.target=null;state.net=id;state.cable=cable;state.part=null;state.schematicRef=schematicRef;updateSelection();renderProperties();}
 function choose(kind,id,schematicRef=null){if(!model||!finishDraft())return;if(construction.active&&!construction.inspect){construction.inspect=true;state.step=3;drawGeometry();updateControls();}draftDirty=false;state.measureRef=null;if(kind==='endpoint'){const at=id.indexOf('|');choose(id.slice(0,at),id.slice(at+1));return;}
  if(kind==='ref'){pickSchematicRef(id);return;}if(kind==='hole'){pickHole(id);return;}
  state.schematicRef=schematicRef;state.schematicPart=null;
  if(kind==='terminal'||kind==='destination'){const[ref,target]=id.split('|'),t=model.terminals.find(t=>t.ref===ref);if(!t)return;if(target){const trace=B.trace(model,ref,target),required=trace?R.traceStage(model,trace):state.step;if(state.step<required)setStep(required);}globalThis.StudentSelection?.notify(model.doc.components.some(c=>c.id===t.part)?t.part:null);state.part=t.part;state.ref=ref;state.target=target||null;if(target&&root.classList.contains('bb-side-by-side'))state.isolate=true;state.net=t.net;state.cable=null;updateSelection();renderProperties();return;}
  if(kind==='source-field'){const[part,field]=id.split('|');openSource(part,field);return;}if(kind==='source'){openSource(id,'frequency');return;}
  if(kind==='part'){globalThis.StudentSelection?.notify(model.doc.components.some(c=>c.id===id)?id:null);const c=model.doc.components.find(c=>c.id===id);if(c?.type==='V'&&!root.classList.contains('bb-side-by-side')){if(model.dcSources?.some(v=>v.id===id)){openSource(id,dcParameter(id));return;}openSource(id,'frequency');return;}if(c?.type==='V'&&model.dcSources?.some(v=>v.id===id)){state.schematicPart=id;id='PSU';}if(c?.type==='M'&&model.experiment){state.schematicPart=id;id='IC1';}if(c&&['G','J'].includes(c.type)){selectNet(model.nets.find(n=>n.index===model.topology.nodes[id+':'+M.PINS[c.type][0]]).id);return;}state.part=id;state.ref=null;state.target=null;state.net=null;state.cable=null;updateSelection();renderProperties();return;}
  if(kind==='net'){selectNet(id);return;}
  if(kind==='pin'){const at=id.lastIndexOf(':'),pin=model.devicePins.find(p=>p.component===id.slice(0,at)&&p.number===Number(id.slice(at+1)));const terminal=model.terminals.find(t=>t.part===pin.component&&t.number===pin.number);if(terminal)choose('terminal',terminal.ref);return;}
  if(['wire','contact','channel'].includes(kind)){const c=model.connections.find(c=>c.kind===kind&&c.id===id);if(c){if(root.classList.contains('bb-side-by-side'))state.isolate=true;selectNet(c.net,c.key);}return;}if(kind==='action')command(id);
 }
 function command(name){if(name==='board-closeup'){setFraming(settings.framing==='board'?'bench':'board');return;}if(name==='pair'){if(!sideBySide.matches||!finishDraft())return;settings.sideBySide=!(settings.schema&&settings.sideBySide);settings.schema=true;save();drawGeometry(true);updateControls();return;}if(name==='locate-board'||name==='locate-schema'){showLocation(name==='locate-board'?'board':'schema');return;}if(name==='lab-check'||name==='build-check'){if(name==='build-check')labTab='assembly';openChecks();return;}if(name.startsWith('build-')){const trigger=document.activeElement;constructionCommand(name);if(trigger?.closest('.bb-guide')&&trigger.closest('[hidden]'))root.querySelector(construction.active?'[data-bb-command="build-next"]':construction.guideStatus==='complete'?'[data-bb-command="build-check"]':'[data-bb-command="build-start"]').focus({preventScroll:true});return;}if(name==='schema-fit'){fitSchemaView();return;}if(name==='schema-in'||name==='schema-out'){schemaZoomStep(name==='schema-in'?1:-1);return;}if(name==='show-schema'){revealSchema();root.querySelector('.bb-schema-wrap').scrollIntoView({block:'end',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;}if(name==='help'){if(!helpDialog.open)helpDialog.showModal();return;}if(name==='cancel-edit'){draftDirty=false;renderProperties();return;}if(name==='show-connections'){propertyPanel.open=true;propertyPanel.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;}if(name==='show-board'){if(window.PhysicalBreadboardWorkbench?.active){window.PhysicalBreadboardWorkbench.command('canvas');return;}root.querySelector('.bb-board-wrap').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;}if(['analysis','clear','signal-view','power-view','full-view','undo','redo'].includes(name)&&!finishDraft())return;if(['signal-view','power-view','full-view'].includes(name)){if(name==='power-view'&&!model?.powerCables?.size)return;settings.wiring=name.split('-')[0];save();updateControls();updateSelection();return;}if(name==='analysis'){setMode(false);if(isFree()){const editor=window.circuitEditor;if(!editor.readFields())return;editor.panel='analysis';editor.showProperties(true);editor.renderInspector();editor.setWorkspaceView('both');}else{window.GuidedLab.focusPanel('analysis');window.GuidedLab.setWorkspaceView('both');}return;}
  if(name==='undo'||name==='redo'){if(isFree()){draftDirty=false;window.circuitEditor.undo(name==='redo');refresh();}return;}
  if(['zoom-in','zoom-out','fit'].includes(name)){settings.zoom=name==='fit'?1:Math.max(.7,Math.min(2,Math.round((settings.zoom+(name==='zoom-in'?.15:-.15))*100)/100));save();applyZoom(name==='fit');return;}
  if(name==='isolate'){if(!finishDraft())return;state.isolate=!state.isolate;updateSelection();root.querySelector('[data-bb-command=isolate]')?.focus({preventScroll:true});return;}
  if(name==='clear'){state.measureRef=null;state.isolate=false;state.schematicRef=null;state.schematicPart=null;draftDirty=false;state.part=null;state.ref=null;state.target=null;state.net=null;state.cable=null;updateSelection();renderProperties();return;}
  if(name==='whole-net'){state.cable=null;state.isolate=false;updateSelection();renderProperties();return;}if(name==='next'){setStep(Math.min(3,state.step+1));return;}
  if(name==='supply'){const amp=model?.parts.find(c=>c.type==='U');if(amp)openSource(amp.id,'rail');return;}
  if(name==='scope'){document.dispatchEvent(new CustomEvent('open-bench',{detail:{}}));return;}
  if(name==='export'&&model&&!model.empty){window.circuitEditor.download(construction.active?root.querySelector('.bb-board').outerHTML:R.board(model,{pins:settings.allPins,step:state.step,framing:settings.framing}),'image/svg+xml','breadboard-'+model.context.key+'.svg');return;}
  if(name==='apply-drive')applyChanges(root.querySelector('.bb-property'),state.part,true);
 }
 sourceDialog.addEventListener('click',event=>{if(event.target.closest('[data-bb-cancel]'))sourceDialog.close();});sourceDialog.addEventListener('change',waveVisibility);
 sourceDialog.addEventListener('submit',event=>{event.preventDefault();if(!sourceTarget||sourceTarget.context!==contextKey||sourceTarget.modelKey!==modelKey||sourceTarget.owner!==ownerKey()){sourceDialog.querySelector('.bb-field-error').textContent='Il circuito è cambiato. Chiudi e riapri il canale.';return;}if(applyChanges(sourceDialog,sourceTarget.id))sourceDialog.close();});
 sourceDialog.addEventListener('close',()=>{const target=sourceTarget;sourceTarget=null;if(!enabled()||!target)return;const field=[...root.querySelectorAll('[data-bb-source-field]')].find(el=>el.dataset.bbSourceField===target.id+'|'+target.field),button=field||[...root.querySelectorAll('[data-bb-source]')].find(el=>el.dataset.bbSource===target.id);button?.focus({preventScroll:true});});
 root.addEventListener('click',event=>{
  const menu=event.target.closest('.bb-menu');
  for(const other of root.querySelectorAll('.bb-menu[open]'))if(other!==menu)other.open=false;
  if(menu&&event.target.closest('button')){menu.open=false;menu.querySelector('summary').focus({preventScroll:true});}
  const physical=window.PhysicalBreadboardWorkbench;
  if(physical?.active&&schemaViewport.contains(event.target)){
   const terminal=event.target.closest('[data-bb-ref]');
   if(terminal)physical.pickSchematic(terminal.dataset.bbRef,terminal.getAttribute('aria-label'));
   return;
  }
  const measure=event.target.closest('[data-bb-measure-part]');if(measure){labTab='measure';openChecks();checkDialog.querySelector('[data-bb-lab-filter="part"]').value=measure.dataset.bbMeasurePart;renderChecks();return;}const framing=event.target.closest('[data-bb-framing]');if(framing){setFraming(framing.dataset.bbFraming);return;}const step=event.target.closest('[data-bb-step]');if(step){setStep(Number(step.dataset.bbStep));return;}const button=event.target.closest('[data-bb-command]');if(button){command(button.dataset.bbCommand);return;}for(const kind of ['terminal','destination','endpoint','source-field','part','source','net','pin','ref','hole','wire','contact','channel','action']){const el=event.target.closest('[data-bb-'+kind+']');if(el){choose(kind,el.getAttribute('data-bb-'+kind));if(el.closest('.bb-schema,.bb-board'))revealCounterpart(Boolean(el.closest('.bb-schema')));return;}}if(event.target.closest('.bb-board,.bb-schema'))command('clear');});
 root.addEventListener('input',event=>{if(event.target.matches('[data-bb-field]'))draftDirty=true;});
 root.addEventListener('keydown',event=>{event.stopPropagation();if(event.ctrlKey||event.metaKey||event.altKey)return;const menu=event.target.closest('.bb-menu[open]');if(event.key==='Escape'&&menu){event.preventDefault();menu.open=false;menu.querySelector('summary').focus({preventScroll:true});return;}if(event.key==='Enter'&&event.target.matches('.bb-edit-part input[data-bb-field]')){event.preventDefault();const field=event.target.dataset.bbField;event.target.blur();root.querySelector('.bb-edit-part [data-bb-field="'+field+'"]')?.focus();}else if(event.key==='Escape'&&event.target.closest('.bb-edit-part')){event.preventDefault();command('cancel-edit');root.querySelector('.bb-edit-part summary')?.focus();}else if(event.key==='Escape'&&!event.target.closest('input,select')){command('clear');root.querySelector('.bb-guide-tools summary')?.focus({preventScroll:true});}else if(['Enter',' '].includes(event.key)&&event.target.matches('g[role="button"]')){event.preventDefault();event.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
 root.addEventListener('change',event=>{const el=event.target;if(el.matches('[data-bb-build-part]')){renderBuildIndex();return;}if(el.matches('[data-bb-build-jump]')){if(!finishDraft())return;construction.index=Number(el.value);constructionCommand('build-return');return;}if(el.matches('[data-bb-build-status],[data-bb-guide-note]')){const step=constructionPlan[construction.index],patch=el.matches('[data-bb-build-status]')?{status:el.value,...(el.value==='checked'?{stale:false}:{})}:{note:el.value};if(!saveConstruction(A.setItem(construction,model,step,patch))&&el.matches('[data-bb-build-status]'))el.value=construction.items?.[A.itemKey(step)]?.status||'todo';return;}if(el.matches('[data-bb-checkpoint]')){saveConstruction({...construction,checks:{...construction.checks,[el.dataset.bbCheckpoint]:el.checked}});return;}if(el.matches('[data-bb-package]')){setPackaging(Number(el.value));return;}if(el.matches('[data-bb-build-note]')){saveConstruction({...construction,note:el.value});return;}if(el.closest('.bb-edit-part')&&el.matches('[data-bb-field]')){draftDirty=true;delete el.dataset.bbAccepted;if(applyChanges(el.closest('.bb-property'),state.part))el.dataset.bbAccepted='true';return;}if(el.matches('[data-bb-field]'))draftDirty=true;if(el.matches('[data-bb-preset],[data-bb-instruments]')&&!finishDraft()){updateControls();return;}if(el.matches('[data-bb-preset]')){draftDirty=false;window.GuidedLab.applyBreadboardPreset(el.value);refresh();}if(el.dataset.bbSetting){settings[el.dataset.bbSetting]=el.checked;save();if(el.dataset.bbSetting==='schema'){drawGeometry();}updateControls();updateSelection();}if(el.matches('[data-bb-instruments]')){try{const value=el.value,p=window.GuidedLab.parameters(),config=window.BenchModel.config(p.bench);config.mode=value==='ideal'?'ideal':'real';if(value!=='ideal')for(const ch of config.channels){ch.enabled=true;ch.kind=value;ch.coupling='dc';}if(!window.GuidedLab.setBench(config))throw Error('Configurazione non valida.');refresh();}catch(error){message(error.message,true);}}});
 document.addEventListener('click',event=>{if(!enabled())return;const leaving=event.target.closest('[data-experiment],[data-open-editor]');if(leaving&&!finishDraft()){event.preventDefault();event.stopImmediatePropagation();return;}},true);
 for(const type of ['guided-lab-state','circuit-lab-mode','circuit-lab-document','circuit-lab-view'])document.addEventListener(type,schedule);
 phoneLayout.addEventListener('change',event=>{propertyPanel.open=!event.matches;if(enabled())requestAnimationFrame(()=>applyZoom(true));});
 function savePhysical(board,key){const epoch=isFree()?(window.circuitEditor.projectEpoch||0):(window.GuidedLab.projectEpoch?.()||0);if(key!==ownerKey()+':'+model.context.key+':'+epoch)throw Error('Il progetto è cambiato. Riapri il montaggio prima di modificarlo.');const original=isFree()?window.circuitEditor.doc:window.GuidedLab.document();let study=M.clone(original.assemblyStudy||{version:1,records:{}});if(!study.records[contextKey])study=A.update(study,contextKey,A.signature(model),construction);study.records[contextKey].board=M.clone(board);A.validate(study);if(isFree()){const editor=window.circuitEditor,next=M.clone(editor.doc);next.assemblyStudy=study;M.parse(M.serialize(next));editor.doc=next;editor.persist();}else window.GuidedLab.updateStudies({assemblyStudy:study});}
 window.PhysicalBreadboardWorkbench=new window.PhysicalBreadboardEditor(root,{modeChanged:()=>{schemaView=null;drawGeometry();},locationChanged:updatePhysicalLocation,showSchema:focusSchema,beforeMode:()=>!draftDirty||applyChanges(root.querySelector('.bb-property'),state.part),save:savePhysical,download:(...args)=>window.circuitEditor.download(...args)});
 window.BreadboardWorkbench={measurementReference:()=>enabled()&&!isFree()?model:null,selectedPart:()=>model?.doc.components.some(c=>c.id===state.part)?state.part:null,editOwner:el=>el.closest('.bb-source-dialog')?sourceTarget?.id:state.part,contextId:()=>contextKey,restoreQuantity:(id,key,value,context)=>{if(context!==contextKey||!Number.isFinite(value))return false;try{return commitChanges({[key]:value},id);}catch(error){message(error.message,true);return false;}},centerSelected:()=>{const el=[...root.querySelectorAll('.bb-board [data-bb-part]')].find(el=>el.dataset.bbPart===state.part);if(!el)return false;el.scrollIntoView({block:'center',inline:'center'});return true;},selectPart:id=>{if(!finishDraft())return false;choose('part',id);return true;},refresh,prepare:finishDraft,isActive:enabled,setMode,snapshot:()=>model?{sectionsPerChip:model.sectionsPerChip,packages:M.clone(model.packages||[]),doc:M.clone(model.doc),pinHoles:M.clone(model.pinHoles),wires:M.clone(model.wires),equivalent:B.verify(model).length===0}:null};refresh();
})();
