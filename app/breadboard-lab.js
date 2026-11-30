/* Shared descriptions for on-screen bench checks and standalone assembly sheets. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./breadboard-model'),require('./breadboard-render'),require('./assembly-guide'),require('./free-model'));else root.BreadboardLab=factory(root.BreadboardModel,root.BreadboardRender,root.AssemblyGuide,root.FreeModel);})(typeof globalThis!=='undefined'?globalThis:this,function(B,R,A,M){
 'use strict';const esc=R.esc,short=h=>h?.split(':')[1]||'',phases=['Componenti','Alimentazioni e GND','Segnale','Sonde'];
 const sheetNotes={
  'half-adder':[
   'A banco spento, collega i pin 14 e 11 a +5 V e i pin 7, 5 e 9 a GND.',
   'Unisci i pin 8, 13 e 10 per C̅, i pin 2 e 4 per S e i pin 12 e 3 per C.',
   'Collega RPU da +5 V a P (pin 6) e RPD da Q (pin 1) a GND. Le fasce di D1 e D2 puntano verso A e B. Le fasce di D3 e D4 puntano verso Q.',
   'Collega il pull-down di S a GND. Se monti gli indicatori, inserisci 2,2 kΩ in serie a ciascun LED, con i catodi a GND.',
   'Controlla pin 14 e 7, polarità e cortocircuiti. Accendi con A e B a GND, poi prova i quattro stati applicando 0 V o +5 V a ciascun ingresso.'
  ],
  'cmos-nor':[
   'Figura 9 (1). Alimenta il CD4007UB fra pin 14 (+5 V) e 7 (GND). A è sul pin 6, B sul 3. Unisci 13 a 1 e porta 5 a GND. Y è al collegamento fra 2, 4 e 8.',
   'Usa le due uscite variabili in continua per A e B. Registra Y per 00, 01, 10 e 11 e indica quali transistor conducono.'
  ],
  'cmos-nand':[
   'Figura 9 (2). Alimenta il CD4007UB fra pin 14 (+5 V) e 7 (GND). A è sul pin 6, B sul 3. Unisci 1 a 14 e 5 a 8. Y è al collegamento fra 2, 4 e 13.',
   'Usa le due uscite variabili in continua per A e B. Registra Y per 00, 01, 10 e 11 e confronta le due tabelle.'
  ],
  'precision-rectifier':[
   'Figura 10. Usa le due sezioni di un TL082C, due 1N4148, quattro resistenze uguali fra 10 e 100 kΩ e R₂ pari alla metà di R₁a.',
   'Imposta 10 Vpp a 1 kHz. Tieni CH1 su V₁ e sposta CH2 fra OUT, V₂ e Vₒ′. Registra i valori distinti delle due semionde.'
  ],
  'bridge-rectifier':[
   'Figura 11. Metti R da 2,2 kΩ fra A e B. Se usi LED, scegli un colore per D1/D2 e uno per D3/D4. Imposta una sinusoide da 5 a 10 Hz.',
   'D1/D2 conducono nella semionda positiva, D3/D4 in quella negativa. Collega le sonde ad A e B e le due masse a GND. Leggi Vᴮ − Vᴬ con CH2 − CH1.'
  ],
  'common-source':[
   'Figura 12. Alimenta a +15 V. Monta C₀, C₁ e C₂ da 100 nF e C₃ da 10–100 µF, con il positivo sul source. Usa M3 per tenere separati source (pin 4) e body (pin 7).',
   'Dimensiona Rᴅ, Rₛ, R₁ (> 150 kΩ) e R₂ per il punto di lavoro assegnato. Controlla Vɢ, Vᴅ, Vₛ e Vᴅᴅ con il generatore a zero.',
   'Misura il guadagno a circa 10 kHz con 100–200 mVpp. Prova Rᵢ da 50–100 kΩ e Rᴸ da 5–10 kΩ separatamente. Rimuovili e ripeti la misura del guadagno senza C₃.'
  ],
  'diode-iv':[
   'Figura 1. Collega il 1N4148 e la resistenza di serie all’alimentatore DC. La fascia indica il catodo.',
   'Collega il voltmetro ai capi del diodo e inserisci l’amperometro in serie, interrompendo la maglia. Misura da circa 1 µA a 10 mA. Azzera la tensione prima di cambiare la resistenza.'
  ],
  'half-wave':[
   'Figura 2. L’anodo va a IN, il catodo a OUT. Collega R₁ fra OUT e GND. Imposta il generatore a 10 Vpp e 50 Hz.',
   'Collega le sonde a IN e OUT con entrambe le masse a GND. Misura anche i valori medi con il multimetro in continua.'
  ],
  'half-wave-rc':[
   'Figura 3. Inserisci C₁ da 22–47 µF con il positivo a OUT e il negativo a GND. R₁ resta in parallelo al condensatore.',
   'Misura la tensione continua e il ripple con la sonda. Aggiungi Rᴸ in parallelo e confronta il ripple con Rᴸ a 50 Hz e a 1 kHz.'
  ],
  'mos-iv':[
   'Figure 4 e 5. Usa M1. Il gate è al pin 6 attraverso R₁, il source al pin 7 a massa e il drain al pin 8.',
   'Usa due uscite DC con ritorno comune. Imposta Vᴅₛ a 7 V, misura Iᴅ con l’amperometro in serie al drain e regola Vɢₛ per arrivare a 0,7 mA. Per il carico del voltmetro confronta le letture a monte e a valle di R₁.',
   'Il montaggio proposto usa una sorgente ausiliaria fissa a 9 V sul pin 14. Verifica che sia disponibile al banco. La tensione di drain varia sul pin 8; i riferimenti delle sorgenti sono comuni.'
  ],
  'mos-amplifier':[
   'Figura 6. Riparti da M1 e dal punto di lavoro della quinta giornata. Inserisci Rᴅ da 10 kΩ sul drain e C₁ e C₂ da circa 100 nF in serie a ingresso e uscita.',
   'Mantieni la polarizzazione DC del gate attraverso R₁. Collega il generatore attraverso C₁ e l’oscilloscopio a valle di C₂. Parti da 100 mVpp a 3 kHz.'
  ],
  'nmos-inverter':[
   'Figura 7. Collega il generatore al gate di M1 (pin 6), il source a GND (pin 7) e Rᴅ tra il drain (pin 8, OUT) e +5 V.',
   'Usa una quadra 0–5 V a 50 Hz. Osserva IN e OUT e misura i due livelli di uscita per compilare la tabella di verità.'
  ],
  'nmos-nor':[
   'Paragrafo 2.2. Usa M1 e M3 dello stesso chip. Unisci i drain (pin 8 e 5) a OUT, porta i source (pin 7 e 4) a GND e collega Rᴅ fra OUT e +5 V.',
   'Pilota i gate ai pin 6 e 3 con quadre 0–5 V a 50 Hz e 100 Hz. Mantieni il trigger su IN1 quando sposti la seconda sonda su OUT.'
  ],
  'nmos-nand':[
   'Paragrafo 2.2. Mantieni M1 verso massa. Collega il suo drain (pin 8) al source di M3 (pin 4). OUT è al drain di M3 (pin 5), con Rᴅ verso +5 V.',
   'Il body nMOS è comune al pin 7. Il nodo fra M1 e M3 resta separato da GND. Pilota i pin 6 e 3 con quadre 0–5 V a 50 Hz e 100 Hz.'
  ],
  'cmos-inverter':[
   'Figura 8. Usa M1 e M2 dello stesso chip. IN è al gate comune (pin 6). Unisci i pin 8 e 13 per OUT. Collega il pin 7 a GND e il pin 14 a +5 V.',
   'Osserva IN e OUT con la quadra 0–5 V. Misura il livello basso in uscita e confrontalo con quello dell’inverter nMOS resistivo.'
  ]
 };
 function mountingNotes(model){
  const notes=sheetNotes[model.experiment];
  if(!notes)return [];
  if(!model.parts.some(p=>p.type==='DIP14'))return notes;
  return [...notes,'Inserisci il DIP-14 a cavallo del canale centrale. Con l’alimentazione spenta verifica due volte i pin, i ritorni e i collegamenti di body.'];
 }
 function description(model,step){
  if(step.kind==='part')return step.text+' '+step.endpoints.map(e=>e.label).join(' · ');
  const all=B.terminalList(model),end=e=>{if(!e.hole)return e.label;const near=all.filter(t=>B.group(t.hole)===B.group(e.hole));return(near.length?near.map(t=>t.label).join(', '):model.nets.find(n=>n.groups.includes(B.group(e.hole)))?.name||'Nodo')+' · foro '+short(e.hole);};
  return(step.kind==='wire'?'Ponticello '+step.id:'Cavo')+': '+end(step.endpoints[0])+' → '+end(step.endpoints[1])+'.';
 }
 function related(model,step,id){if(!id)return true;if(step.kind==='part'&&step.id===id)return true;const nodes=new Set(B.terminals(model,id).map(t=>t.node));return step.endpoints.some(e=>e.hole&&model.nets.some(n=>nodes.has(n.index)&&n.groups.includes(B.group(e.hole))));}
 function matches(model,step,state,filter={}){const item=state.items?.[A.itemKey(step)],status=item?.status||'todo';return(!filter.status||filter.status==='pending'&&status!=='checked'||filter.status===status)&&(!filter.phase||String(step.phase)===filter.phase)&&related(model,step,filter.part)&&(!filter.search||(description(model,step)+' '+step.purpose).toLocaleLowerCase().includes(filter.search.toLocaleLowerCase()));}
 function rows(model,plan,state,filter={}){const filtered=plan.filter(s=>matches(model,s,state,filter));return filtered.length?filtered.map(step=>{
  const key=A.itemKey(step),item=state.items?.[key]||{status:'todo',note:''};
  return`<article class="bb-lab-row" data-bb-check-row="${esc(key)}"><div><span class="bb-lab-phase">${phases[step.phase]}</span><p>${esc(description(model,step))}</p><small>${esc(step.purpose)}</small>${item.stale?'<p class="bb-lab-stale">Montaggio cambiato: ricontrolla. Note e misure precedenti sono conservate.</p>':''}</div><div class="bb-lab-row-actions"><button data-bb-inspect="${esc(key)}">Mostra</button><label>Stato<select data-bb-check-status="${esc(key)}" aria-label="Stato ${esc(step.id)}">${Object.entries(A.statuses).map(([value,label])=>`<option value="${value}"${item.status===value?' selected':''}>${label}</option>`).join('')}</select></label></div><details class="bb-lab-note"><summary>Nota${item.note?' · presente':''}</summary><label>Nota del montaggio<textarea data-bb-check-note="${esc(key)}" maxlength="2000">${esc(item.note)}</textarea></label></details></article>`;
 }).join(''):'<p class="bb-lab-empty">Nessuna operazione con questi filtri.</p>';}
 function measurementSteps(model){const all=B.terminalList(model),ground=all.find(t=>t.part==='PSU'&&t.node===-1)||all.find(t=>t.instrument&&t.node===-1)||all.find(t=>t.node===-1),groundHole=ground&&(model.groups.find(g=>g.includes(ground.hole))?.find(h=>!model.occupied.includes(h))||ground.hole),point=R.geometry(model).point;return B.terminalList(model).map(t=>({kind:'measurement',id:t.ref,phase:t.part==='OSC'?3:t.part==='PSU'?1:t.instrument?2:0,terminal:t,purpose:'Tensione rispetto al riferimento comune GND',endpoints:[{hole:t.hole,label:t.label,point:point(t.hole)},...(ground?[{hole:groundHole,label:'GND',point:point(groundHole)}]:[])]}));}
 function reference(model){const doc=model.context?.original||model.original;try{return{topology:M.topology(doc),sourceMap:doc.benchSetup?.sourceMap||{},row:M.operatingPoint(doc).data[0],error:''};}catch(error){return{error:error.message};}}
 function expected(model,step,ref){const t=step.terminal,net=model.nets.find(n=>n.index===t.node);if(!step.endpoints[1])return null;if(Number.isFinite(net?.voltage))return net.voltage;if(t.node===-1)return 0;if(!ref?.row)return null;const target=t.part==='OSC'?model.channels.find(ch=>ch.id===t.channel)?.target:t.schematicRef||t.ref,index=ref.topology.nodes[ref.sourceMap?.[target]||target];if(index===undefined)return null;const value=index<0?0:ref.row.values['N'+(index+1)];return Number.isFinite(value)?value:null;}
 function measurementRows(model,ref,state,filter={}){const steps=measurementSteps(model).filter(step=>{const t=step.terminal;return(filter.part==='*'||filter.part?t.part===filter.part||filter.part==='*':t.part==='PSU'||t.part==='OSC'&&t.pin?.endsWith('tip'))&&(!filter.search||(t.label+' '+short(t.hole)).toLocaleLowerCase().includes(filter.search.toLocaleLowerCase()));});
 return '<p class="bb-measure-intro">Tensioni in V rispetto a GND. Il riferimento DC è il punto di lavoro del modello, distinto dall’ampiezza del segnale. Per forme d’onda e ampiezze usa il grafico.</p>'+steps.map(step=>{const t=step.terminal,key=A.itemKey(step),item=state.items?.[key],value=expected(model,step,ref),measured=item?.measured,old=measured&&measured.stamp!==A.operationStamp(model,step),ground=step.endpoints[1];return`<article class="bb-measure-row" data-bb-measure-row="${esc(key)}"><h3>${esc(t.label)}</h3><p>Puntale: <strong>${esc(short(t.hole))}</strong> · Riferimento GND: <strong>${ground?esc(short(ground.hole)):'non disponibile'}</strong></p><p>${Number.isFinite(model.nets.find(n=>n.index===t.node)?.voltage)?'Impostazione nominale alimentatore':'Riferimento DC del modello'}: <strong>${value===null?'non disponibile':esc(R.fmt(value,'V'))}</strong></p>${value===null&&ref?.error?'<small>Il punto di lavoro non è disponibile per questo circuito.</small>':''}${measured?`<p class="bb-saved-measure">Misura al banco${old?' · precedente configurazione':''}: <strong>${esc(R.fmt(measured.value,'V'))}</strong><small>${esc(new Date(measured.date).toLocaleString('it-IT'))}${measured.expected!==undefined&&measured.expected!==null?' · riferimento alla registrazione: '+esc(R.fmt(measured.expected,'V')):''}</small></p>`:''}<div class="bb-measure-actions"><button data-bb-measure-show="${esc(t.ref)}">Mostra punto</button><label>Misura al banco (V)<input type="text" inputmode="decimal" data-bb-measure-value="${esc(key)}" placeholder="es. 0,12" value=""></label><button data-bb-measure-save="${esc(key)}">Salva misura</button></div></article>`;}).join('')+(steps.length?'':'<p>Nessun punto con questi filtri.</p>');}
 function report(model,plan,state,{title='Scheda di montaggio',date=new Date().toISOString(),ref=reference(model)}={}){
  state=A.reconcile(state,model,plan.concat(measurementSteps(model)));const all=B.terminalList(model),measures=measurementSteps(model),currentKeys=new Set([...plan,...measures].map(A.itemKey)),fmt=v=>Number.isFinite(v)?R.fmt(v,'V'):'—';
  const operationRows=plan.map((step,i)=>{const item=state.items?.[A.itemKey(step)];return'<tr><td>'+(i+1)+'</td><td>'+esc(description(model,step))+'<small>'+esc(step.purpose)+'</small></td><td>'+esc(A.statuses[item?.status||'todo'])+(item?.stale?'<small>Da ricontrollare dopo una modifica</small>':'')+'</td><td>'+esc(item?.note||'')+'</td></tr>';}).join('');
  const terminalRows=[...model.parts,...model.sources,{id:'PSU'},{id:'OSC'}].flatMap(c=>B.terminals(model,c.id)).map(t=>'<tr><td>'+esc(t.label)+'</td><td>'+esc(short(t.hole))+'</td><td>'+esc(t.network)+'</td><td>'+esc(t.targets.map(o=>o.label+' · '+short(o.hole)).join('; '))+'</td></tr>').join('');
  const measurementRows=measures.filter(s=>s.terminal.part==='PSU'||s.terminal.part==='OSC'&&s.terminal.pin.endsWith('tip')||state.items?.[A.itemKey(s)]?.measured).map(step=>{const t=step.terminal,m=state.items?.[A.itemKey(step)]?.measured,old=m&&m.stamp!==A.operationStamp(model,step);return'<tr><td>'+esc(t.label)+'<small>Puntale '+esc(short(t.hole))+' · GND '+esc(short(step.endpoints[1]?.hole)||'non disponibile')+'</small></td><td>'+esc(fmt(expected(model,step,ref)))+'</td><td>'+esc(m?fmt(m.value):'Non registrata')+(old?'<small>Precedente configurazione</small>':'')+'</td><td>'+(m?esc(new Date(m.date).toLocaleString('it-IT'))+'<small>Riferimento alla registrazione: '+esc(fmt(m.expected))+'</small>':'—')+'</td></tr>';}).join('');
  const retired=Object.entries(state.items||{}).filter(([key])=>!currentKeys.has(key)),history=retired.length?'<h2>Annotazioni di operazioni non più presenti</h2><ul>'+retired.map(([key,item])=>'<li>'+esc(key)+' · '+esc(A.statuses[item.status])+' · '+esc(item.note)+(item.measured?' · misura precedente '+esc(fmt(item.measured.value)):'')+'</li>').join('')+'</ul>':'';
  const sourceSettings=[...(model.dcSources||[]),...model.sources].map(c=>{const w=c.wave||{},active=['sine','square','triangle'].includes(w.kind)?['vpp','frequency','offset','phase',...(w.kind==='square'?['duty']:[])]:w.kind==='dc'?['level']:w.kind==='pulse'?['low','high','width','period','delay']:w.kind==='step'?['low','high','delay']:['level','frequency'];const fields=[['vpp','Ampiezza','Vpp'],['frequency','Frequenza','Hz'],['offset','Offset','V'],['level','Livello DC','V'],['phase','Fase','°'],['duty','Duty cycle','%'],['low','Livello basso','V'],['high','Livello alto','V'],['width','Durata impulso','s'],['period','Periodo','s'],['delay','Ritardo','s']].filter(([key])=>active.includes(key)&&Number.isFinite(w[key])).map(([key,label,unit])=>label+' '+R.fmt(w[key],unit));return'<li>'+esc((c.label||c.id)+' · '+({sine:'Sinusoide',square:'Onda quadra',triangle:'Triangolare',dc:'Continua',pulse:'Impulso',step:'Gradino'}[w.kind]||w.kind)+' · '+fields.join('; '))+'</li>';}).join('');
  const modelSettings=model.parts.filter(p=>p.type==='U').map(p=>{const c=p.component,q=M.physical(c);return'<li>'+esc(p.id+' · '+({ideal:'Ideale',limited:'Banda e saturazione',physical:'Fisico semplificato'}[c.model]||c.model)+' · V+ '+R.fmt(q.positive,'V')+' · V− '+R.fmt(q.negative,'V'))+'</li>';}).join('');
  const diagram=R.board(model,{step:3,pins:true,framing:'bench'}).replace(/ role="button"| tabindex="0"/g,'').replace(/<text[^>]*data-bb-guide-caption=""[^>]*>[\s\S]*?<\/text>/g,'');
  const notes=mountingNotes(model);
  const packageSummary=model.parts.some(c=>c.type==='DIP14')?'1 CD4007UB · DIP-14':model.packages.length+' TL082 · '+model.sectionsPerChip+' sezione/i per integrato';
  const instrument=model.channels.map(ch=>ch.id+' · '+ch.target+' · '+ch.kind+' · '+ch.coupling.toUpperCase()).join('; ');
  return'<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><style>body{font:14px/1.5 system-ui,sans-serif;color:#243b30;max-width:1100px;margin:32px auto;padding:0 20px}h1{font-size:26px}h2{font-size:19px;margin-top:32px}.terminals-table th:nth-child(1){width:20%}.terminals-table th:nth-child(2){width:7%;white-space:nowrap}.terminals-table th:nth-child(3){width:9%}.terminals-table td:nth-child(2){white-space:nowrap}.assembly-table th:nth-child(1){width:4%}.assembly-table th:nth-child(2){width:55%}.assembly-table th:nth-child(3){width:16%}table{border-collapse:collapse;width:100%;margin:12px 0}th,td{border:1px solid #cbd5c6;padding:8px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#edf3e8}small{display:block;font-size:11px;color:#52654b}.meta,.note{background:#f3f7ee;padding:12px;border-radius:6px}.note{white-space:pre-wrap}button{padding:10px 16px;cursor:pointer}svg{display:block;width:100%;height:auto}.bb-wire-label{display:none}.bb-board text{font-family:system-ui,sans-serif}.board-page{break-before:page}.board-page svg{max-height:240mm}thead{display:table-header-group}tr{break-inside:avoid}@page{size:A4;margin:14mm}@media print{body{margin:0;padding:0;font-size:10px;max-width:none}button{display:none}h1{font-size:20px}h2{font-size:15px}th,td{padding:5px}small{font-size:9px}h2{break-after:avoid}}</style></head><body><button onclick="window.print()">Stampa / Salva in PDF</button><h1>'+esc(title)+'</h1><p class="meta">Generata: '+esc(new Date(date).toLocaleString('it-IT'))+'<br>Basetta: '+esc(model.modules[0]?.rows||0)+' file · '+esc(packageSummary)+'.<br>Sonde: '+esc(instrument||'Nessuna')+'</p><p>Collegamenti previsti dal progetto. Stati e misure al banco sono registrazioni manuali; i riferimenti DC appartengono al modello corrente.</p>'+(notes.length?'<h2>Montaggio e misure dalla scheda</h2><ul>'+notes.map(note=>'<li>'+esc(note)+'</li>').join('')+'</ul>':'')+'<h2>Impostazioni di riferimento</h2><ul>'+sourceSettings+modelSettings+'</ul><h2>Componenti, pin e collegamenti</h2><table class="terminals-table"><thead><tr><th>Terminale</th><th>Foro</th><th>Rete</th><th>Collegato a</th></tr></thead><tbody>'+terminalRows+'</tbody></table><h2>Lista di montaggio e controllo</h2><table class="assembly-table"><thead><tr><th>N.</th><th>Operazione e scopo</th><th>Stato manuale</th><th>Nota</th></tr></thead><tbody>'+operationRows+'</tbody></table><h2>Punti di misura</h2><p>Valori in V rispetto a GND. I riferimenti DC sono punti di lavoro; le alimentazioni sono impostazioni nominali. Le ampiezze dei segnali si consultano nei grafici.</p><table><thead><tr><th>Punto e riferimento</th><th>Modello / nominale (V)</th><th>Misura al banco (V)</th><th>Data e riferimento originale</th></tr></thead><tbody>'+measurementRows+'</tbody></table><h2>Controlli suggeriti</h2><ul>'+A.checks.map(([id,label])=>'<li>'+esc(state.checks?.[id]?'Confermato manualmente: ':'Da verificare: ')+esc(label)+'</li>').join('')+'</ul>'+(state.note?'<h2>Appunti del montaggio</h2><p class="note">'+esc(state.note)+'</p>':'')+history+'<section class="board-page"><h2>Riferimento grafico del montaggio</h2><p>Gli incroci dei cavi non creano contatti. Le tabelle indicano terminali e fori effettivi.</p>'+diagram+'</section></body></html>';
 }
 return{phases,description,related,matches,rows,measurementSteps,reference,expected,measurementRows,report,mountingNotes};
});
