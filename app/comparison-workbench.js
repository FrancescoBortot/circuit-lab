/* Data-to-model workflow, shared by every guided circuit and the free editor. */
(() => {
 'use strict';const D=window.ComparisonData,E=window.ExperimentComparison,L=window.LabModel,M=window.FreeModel,C=window.StudyContext,esc=window.LabFiles.esc;
 const owner=()=>window.circuitEditor?.active?window.circuitEditor:window.GuidedLab;
 const current=()=>window.circuitEditor?.active?M.clone(window.circuitEditor.doc):window.GuidedLab.document();
 const key=(doc,kind,channel)=>(doc.mode==='free'?'free':doc.experiment)+':'+kind+(channel?':'+channel:'');
 const commit=(doc,study)=>{const next=M.clone(doc);next.comparisonStudy=study;if(doc.mode==='free'){M.parse(M.serialize(next));const editor=window.circuitEditor;editor.doc=next;editor.persist();}else window.GuidedLab.updateStudies({comparisonStudy:study});};
 function open(){const existing=document.querySelector('.comparison-dialog[open]');if(existing){window.StudentDock?.activate(existing);return;}const text=owner().snapshot();if(!text)return;const initial=JSON.parse(text),params=initial.mode==='free'?null:initial.circuits[L.CATALOG.find(c=>c.id===initial.experiment).type],dialog=document.createElement('dialog');dialog.className='workbench-dialog comparison-dialog';dialog.setAttribute('aria-labelledby','comparisonTitle');
 const precision=params?.type==='precision-rectifier',bridge=params?.type==='bridge-rectifier';
 dialog.innerHTML=`<div class="dialog-heading"><h2 id="comparisonTitle">Confronta misure</h2><button data-cmp-close aria-label="Chiudi confronto dati">×</button></div><div class="comparison-fields"><label>Tipo di confronto<select data-cmp-kind>${(L.semiconductor.is(params)?L.analyses(params).filter(([key])=>key!=='xy'):[['time','Transitorio · OUT rispetto a GND'],['bode','Bode · guadagno e fase'],['charge','Carica · picco rispetto alla baseline'],['vtc','VTC · ampiezze Vpp'],...(initial.mode==='free'?[['dc','Scansione DC']]:[])]).map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select></label>${precision?'<label>Nodo misurato<select data-cmp-node><option value="">OUT · U1</option><option value="v2">V₂</option><option value="aux">Vₒ′ · U2</option></select></label>':''}${bridge?'<label>Dati del ponte<select data-cmp-bridge><option value="difference">Una colonna Vᴮ − Vᴬ</option><option value="pair">Due canali · CH1 su A, CH2 su B</option></select></label>':''}<label>Nome dei dati<input data-cmp-name maxlength="120" value="I miei dati"></label><label>Condizioni della misura<input data-cmp-conditions maxlength="500" placeholder="Segnale, frequenza, sonde, accoppiamento…"></label><label>Apri CSV<input type="file" data-cmp-file accept=".csv,.txt,.tsv,text/plain,text/csv"></label></div><textarea data-cmp-raw aria-label="Dati sperimentali CSV" placeholder="tempo_ms;tensione_V;u_V&#10;0;0;0.01&#10;1;3.16;0.01"></textarea><p data-cmp-instrument hidden role="status"></p><div class="comparison-fields"><label><input data-cmp-header type="checkbox" checked> Prima riga con intestazioni</label><label>Separatore<select data-cmp-delimiter><option value="auto">Automatico</option><option value=";">Punto e virgola</option><option value=",">Virgola</option><option value="tab">Tab</option></select></label><label>Decimali<select data-cmp-decimal><option value=".">Punto</option><option value=",">Virgola</option></select></label><label>Colonna asse X<input data-cmp-x type="number" min="1" max="41" value="1"></label><label><span data-cmp-y-label>Colonna misura</span><input data-cmp-y type="number" min="1" max="41" value="2"></label><label><span data-cmp-sigma-label>Colonna u standard (opzionale)</span><input data-cmp-sigma type="number" min="1" max="41"></label>${bridge?'<label data-cmp-pair hidden>Colonna CH1 · A<input data-cmp-subtract type="number" min="1" max="41" value="2"></label><label data-cmp-pair hidden>Unità CH1<select data-cmp-subtract-unit><option>V</option><option>mV</option><option>µV</option></select></label>':''}<label>Colonna fase in gradi (Bode, opzionale)<input data-cmp-phase type="number" min="1" max="41"></label><label>Unità X<select data-cmp-xunit></select></label><label><span data-cmp-yunit-label>Unità misura</span><select data-cmp-yunit></select></label><label>Ai fronti esatti<select data-cmp-side><option value="right">Valore subito dopo il fronte</option><option value="left">Valore subito prima del fronte</option></select></label></div><label><input type="checkbox" data-cmp-independent> Dichiaro indipendenti le incertezze standard inserite (contributi comuni non inclusi).</label><div data-cmp-baseline-fields hidden><div class="comparison-baseline-controls"><label>Tensione di uscita nel CSV<select data-cmp-reference><option value="relative">Picco già riferito alla baseline · ΔV</option><option value="absolute">Massimo assoluto Vmax + colonna baseline</option></select></label><label>Colonna baseline (stessa unità di Vmax)<input data-cmp-baseline type="number" min="1" max="41" step="1" disabled></label></div><p class="field-hint">Confrontiamo ΔV = Vmax − Vbase. Il CSV originale resta conservato. L’eventuale colonna u deve contenere l’incertezza di ΔV, includendo la baseline e le sue correlazioni.</p></div><p class="comparison-kind-note"></p><div class="flow-actions"><button data-cmp-import>Controlla e salva i miei dati</button><button data-cmp-run>Confronta col modello attuale</button><button data-cmp-csv disabled>CSV confronto</button><button data-cmp-report disabled>Relazione HTML</button><button data-cmp-png disabled>Grafici PNG</button><button data-cmp-svg disabled>Grafici SVG</button><button type="button" data-cmp-source disabled>Codice grafico</button><button data-cmp-original disabled>CSV originale</button></div><p data-cmp-status role="status"></p><div data-cmp-summary></div><div class="comparison-plot"><svg id="comparisonPlot" aria-label="Dati misurati e modello teorico"></svg></div><div class="comparison-plot"><svg id="comparisonResidualPlot" aria-label="Residui misura meno modello"></svg></div><div class="comparison-table"></div>`;
 const contextLabel=document.createElement('p');contextLabel.className='comparison-context';contextLabel.textContent='Circuito: '+(initial.mode==='free'?initial.name:window.LabModel.CATALOG.find(c=>c.id===initial.experiment).name)+' · Le misure sono confrontate con i parametri attuali di questo circuito.';dialog.querySelector('.dialog-heading').after(contextLabel);const help=document.createElement('details');help.className='comparison-extra comparison-help';help.innerHTML='<summary>Quale confronto usare?</summary><p><strong>Questo pannello:</strong> confronta le tue misure con il modello del circuito attuale. Per VTC in ampiezza, linearità in carica e diodo puoi calcolare anche un fit delle misure. I dati restano nel progetto JSON.</p><p><strong>Confronto tra simulazioni:</strong> sovrappone curve calcolate in condizioni diverse; non importa misure.</p><p><strong>Fit RC:</strong> stima τ o la frequenza di taglio dalle misure RC, con residui e incertezze. È uno studio separato e non riutilizza automaticamente la tabella di questo pannello.</p><button data-open-rc>Apri lo studio specifico RC</button>';help.querySelector('button').addEventListener('click',()=>dialog.close());dialog.querySelector('.dialog-heading').after(help);document.body.append(dialog);const $=s=>dialog.querySelector(s),tasks=new window.CircuitTasks();let dataset=null,result=null,resultDoc=null,revision=0,fileTicket=0,originalRaw=null,displayedRaw=null,wasInstrument=false;
 const plot=new window.LabPlot($('#comparisonPlot'),()=>{}),residual=new window.LabPlot($('#comparisonResidualPlot'),()=>{});
 const exporter=window.PlotExport,exportChoices=exporter.addControls($('[data-cmp-png]'),true,graphExport,true);
 const fitAxes={vtc:{xUnit:'Vpp',unit:'Vpp'},charge:{xUnit:'C',unit:'V'},diodeIV:{xUnit:'V',unit:'A'}};
 const fitControls=document.createElement('div');fitControls.className='comparison-fit-controls';fitControls.hidden=true;
 fitControls.innerHTML='<label><input type="checkbox" data-cmp-fit> <span data-cmp-fit-label>Fit lineare delle misure</span></label><label><span data-cmp-fit-unit>Fino a (Vpp)</span> <input data-cmp-fit-max inputmode="decimal" placeholder="Ultima misura" disabled></label><p data-cmp-fit-note role="status"></p>';
 $('[data-cmp-summary]').before(fitControls);
 const mappingLine=document.createElement('p');mappingLine.className='comparison-mapping';mappingLine.setAttribute('data-cmp-mapping','');$('[data-cmp-summary]').before(mappingLine);
 const residualNote=document.createElement('p');residualNote.className='field-hint';residualNote.setAttribute('data-cmp-residual-note','');$('#comparisonResidualPlot').closest('.comparison-plot').after(residualNote);
 let fit=null,wizard;
 const identity=()=>{const d=current();return d.mode==='free'?'free:'+window.circuitEditor.projectEpoch:'guided:'+d.session?.id+':'+d.experiment;},origin=identity();
 const sameContext=()=>identity()===origin;
 function requireContext(){if(!sameContext())throw Error('Questo pannello appartiene a un’altra esperienza o progetto. Torna al circuito indicato oppure chiudi il pannello e riaprilo. La bozza è conservata.');}
 // A textarea normalizes CRLF. Retain the exact file text until it is edited.
 const rawValue=()=>originalRaw!==null&&$('[data-cmp-raw]').value===displayedRaw?originalRaw:$('[data-cmp-raw]').value;
 function setRaw(value){originalRaw=value;$('[data-cmp-raw]').value=value;displayedRaw=$('[data-cmp-raw]').value;}
 function detectInstrument(){
  const note=$('[data-cmp-instrument]'),locked=['header','delimiter','decimal','x','y','sigma','phase','xunit','yunit','kind'];
  for(const n of locked)$('[data-cmp-'+n+']').disabled=false;
  note.hidden=true;note.textContent='';const raw=rawValue();let parsed=null;
  if(raw.trim())parsed=window.RCAnalysis.instrumentTable(window.RCAnalysis.rows(raw));
  if(parsed&&paired())throw Error('Il CSV Tektronix contiene una sola traccia. Scegli un CSV con tempo, CH1 e CH2 sincronizzati.');
  if(parsed&&![...$('[data-cmp-kind]').options].some(option=>option.value==='time'))throw Error('Questa esperienza richiede una tabella di tensioni e correnti.');
  if(!parsed){if(wasInstrument){for(const[n,v]of [['delimiter','auto'],['decimal','.'],['x','1'],['y','2'],['sigma',''],['phase','']])$('[data-cmp-'+n+']').value=v;$('[data-cmp-header]').checked=true;}wasInstrument=false;return;}
  wasInstrument=true;$('[data-cmp-kind]').value='time';$('[data-cmp-xunit]').innerHTML=D.xUnits('time').map(u=>`<option>${u}</option>`).join('');$('[data-cmp-yunit]').innerHTML=D.yUnits('time').map(u=>`<option>${u}</option>`).join('');
  for(const[n,v]of [['delimiter',','],['decimal','.'],['x','4'],['y','5'],['sigma',''],['phase',''],['xunit','s'],['yunit','V']])$('[data-cmp-'+n+']').value=v;
  $('[data-cmp-header]').checked=false;for(const n of locked)$('[data-cmp-'+n+']').disabled=true;
  note.hidden=false;note.textContent=window.RCAnalysis.instrumentSummary(parsed)+' Importa il canale che hai misurato su OUT rispetto a GND; il numero CH non identifica il nodo del circuito.';
  $('.comparison-kind-note').textContent='Traccia nel tempo: verifica segnale, nodo misurato e origine temporale prima del confronto con OUT.';
 }
 function status(message,error=false){
  const available=Boolean(dataset)&&sameContext();
  $('[data-cmp-run]').disabled=!available;$('[data-cmp-import]').disabled=Boolean(dataset)||!sameContext();
  $('[data-cmp-import]').hidden=Boolean(dataset);
  $('[data-cmp-run]').textContent=result?'Ricalcola confronto':'Confronta col modello attuale';
  $('[data-cmp-status]').textContent=message;$('[data-cmp-status]').classList.toggle('field-error',error);
  const count=available?(dataset.points??D.parse(dataset.raw,dataset.format).points).filter(row=>row.sigma>0).length:0;
  mappingLine.hidden=!available;
  mappingLine.textContent=available?dataset.name+' · '+(count?count+' misure con incertezza standard positiva':'Nessuna incertezza standard associata'):'';
  const kind=dataset?.format.kind;fitControls.hidden=!available||!Object.hasOwn(fitAxes,kind);
  $('[data-cmp-fit-unit]').textContent='Fino a ('+({charge:'pC',diodeIV:'V',vtc:'Vpp'}[kind]||'Vpp')+')';
  $('[data-cmp-fit-label]').textContent=kind==='diodeIV'?'Fit semilogaritmico delle misure':'Fit lineare delle misure';
 }
 function clearResult(){revision++;tasks.cancel();result=null;resultDoc=null;fit=null;fitControls.hidden=true;mappingLine.hidden=true;residualNote.textContent='';for(const s of ['csv','report','png','svg','source'])$('[data-cmp-'+s+']').disabled=true;plot.clear();residual.clear();$('.comparison-table').replaceChildren();$('[data-cmp-summary]').replaceChildren();}
 const target=()=>precision?$('[data-cmp-node]').value:'';
 const paired=()=>bridge&&$('[data-cmp-bridge]').value==='pair';
 function bridgeControls(){
  if(!bridge)return;
  for(const field of dialog.querySelectorAll('[data-cmp-pair]'))field.hidden=!paired();
  $('[data-cmp-y-label]').textContent=paired()?'Colonna CH2 · B':'Colonna misura';
  $('[data-cmp-yunit-label]').textContent=paired()?'Unità CH2':'Unità misura';
  $('[data-cmp-raw]').placeholder=paired()?'tempo_ms;CH1_A_V;CH2_B_V\n0;0,7;-0,7':'tempo_ms;VB_meno_VA_V\n0;-1.4';
  $('.comparison-kind-note').textContent=paired()?'Le colonne CH1 e CH2 devono riferirsi agli stessi istanti. Per la differenza si sottrae CH1 da CH2.':'Indica la colonna Vᴮ − Vᴬ, calcolata come CH2 − CH1 con CH1 su A e CH2 su B.';

  $('[data-cmp-sigma-label]').textContent=paired()?'Colonna u di Vᴮ − Vᴬ (opzionale)':'Colonna u standard (opzionale)';
 }
 function baselineControls(){$('[data-cmp-baseline-fields]').hidden=$('[data-cmp-kind]').value!=='charge';$('[data-cmp-baseline]').disabled=$('[data-cmp-reference]').value!=='absolute';}
 function options(){if($('[data-cmp-kind]').value==='charge'&&$('[data-cmp-reference]').value==='absolute'&&!$('[data-cmp-baseline]').value.trim())throw Error('Seleziona la colonna della baseline misurata.');const kind=$('[data-cmp-kind]').value,col=name=>$('[data-cmp-'+name+']').value.trim()===''?null:Number($('[data-cmp-'+name+']').value)-1;return{kind,header:$('[data-cmp-header]').checked,delimiter:$('[data-cmp-delimiter]').value==='tab'?'\t':$('[data-cmp-delimiter]').value,decimal:$('[data-cmp-decimal]').value,xColumn:col('x'),yColumn:col('y'),sigmaColumn:col('sigma'),phaseColumn:kind==='bode'?col('phase'):null,baselineColumn:kind==='charge'&&$('[data-cmp-reference]').value==='absolute'?col('baseline'):null,xUnit:$('[data-cmp-xunit]').value,yUnit:$('[data-cmp-yunit]').value,side:$('[data-cmp-side]').value,...(target()?{target:target()}:{}),...(paired()?{subtractColumn:col('subtract'),subtractUnit:$('[data-cmp-subtract-unit]').value}:{}),independent:$('[data-cmp-independent]').checked};}
 function loadKind(event){const pending=event?.type==='change'&&(event.reuse||!dataset||rawValue()!==dataset.raw)?{
  raw:rawValue(),name:$('[data-cmp-name]').value,conditions:$('[data-cmp-conditions]').value,
  ...(event.reuse?{mapping:Object.fromEntries(['x','y','sigma','header','delimiter','decimal','xunit','yunit','side','independent'].map(field=>{
   const el=$('[data-cmp-'+field+']');return [field,el.type==='checkbox'?el.checked:el.value];
  }))}:{})
 }:null;clearResult();const kind=$('[data-cmp-kind]').value;
 if(precision)contextLabel.textContent='Raddrizzatore di precisione · '+(D.channels[target()]||'OUT · U1');
 $('[data-cmp-xunit]').innerHTML=D.xUnits(kind).map(u=>`<option>${u}</option>`).join('');$('[data-cmp-yunit]').innerHTML=D.yUnits(kind).map(u=>`<option>${u}</option>`).join('');$('.comparison-kind-note').textContent=D.currentKinds.includes(kind)?'Scegli la colonna della tensione sul dispositivo e quella della corrente. Il confronto e i residui sono espressi in ampere.':kind==='vtc'?'In VTC le colonne di tensione rappresentano ampiezze picco-picco, alla frequenza impostata.':kind==='charge'?'Inserisci la carica nominale iniettata e il picco di uscita rispetto alla baseline.':kind==='time'&&params?.type==='bridge-rectifier'?'Seleziona la colonna Vᴮ − Vᴬ (CH2 − CH1 con CH1 su A e CH2 su B).':'I confronti mantengono unità e riferimento del circuito corrente.';dataset=current().comparisonStudy?.records?.[key(current(),kind,target())]||null;
 if(dataset){setRaw(dataset.raw);$('[data-cmp-name]').value=dataset.name;$('[data-cmp-conditions]').value=dataset.conditions||'';const f=dataset.format;for(const[k,n]of [['delimiter','delimiter'],['decimal','decimal'],['xUnit','xunit'],['yUnit','yunit'],['side','side']])$('[data-cmp-'+n+']').value=f[k]==='\t'?'tab':f[k];for(const[k,n]of [['xColumn','x'],['yColumn','y'],['sigmaColumn','sigma'],['phaseColumn','phase']])$('[data-cmp-'+n+']').value=f[k]===null?'':f[k]+1;$('[data-cmp-header]').checked=f.header;$('[data-cmp-independent]').checked=f.independent;status('Dati salvati riaperti: ricalcola il confronto sul modello attuale.');}else{setRaw('');$('[data-cmp-name]').value='I miei dati';$('[data-cmp-conditions]').value='';$('[data-cmp-x]').value='1';$('[data-cmp-y]').value='2';$('[data-cmp-sigma]').value='';$('[data-cmp-phase]').value='';$('[data-cmp-header]').checked=true;status('Inserisci i tuoi dati; l’originale rimarrà conservato nel progetto.');}if(pending?.raw&&!dataset){setRaw(pending.raw);$('[data-cmp-name]').value=pending.name;$('[data-cmp-conditions]').value=pending.conditions;
 if(pending.mapping)for(const [field,value] of Object.entries(pending.mapping)){
  const el=$('[data-cmp-'+field+']');if(el.type==='checkbox')el.checked=value;else el.value=value;
 }
 status('Dati in preparazione conservati: conferma colonne e unità per il nuovo confronto.');}if(dataset?.format?.baselineColumn!==undefined&&dataset.format.baselineColumn!==null){$('[data-cmp-reference]').value='absolute';$('[data-cmp-baseline]').value=String(dataset.format.baselineColumn+1);}else{$('[data-cmp-reference]').value='relative';$('[data-cmp-baseline]').value='';}
 if(bridge){
   const f=dataset?.format;
   $('[data-cmp-bridge]').value=f?.subtractColumn!==undefined?'pair':(dataset?'difference':$('[data-cmp-bridge]').value);
   $('[data-cmp-subtract]').value=f?.subtractColumn!==undefined?f.subtractColumn+1:2;
   $('[data-cmp-subtract-unit]').value=f?.subtractUnit||'V';
   bridgeControls();
 }
 baselineControls();$('[data-cmp-original]').disabled=!dataset||!sameContext();
 if(fitControls.dataset.kind!==kind){fitControls.dataset.kind=kind;$('[data-cmp-fit-max]').value='';$('[data-cmp-fit]').checked=false;}}
 async function calculate(){if(!dataset)throw Error('Controlla e salva prima i dati.');clearResult();const runRevision=revision,doc=current(),modelStamp=C.stamp(doc);status('Calcolo del modello in corso…');const calculated=await tasks.run('compareObservations',{doc,dataset});if(runRevision!==revision)return;if(modelStamp!==C.stamp(current())){clearResult();status('Il circuito è cambiato durante il calcolo: dati conservati, confronto da ricalcolare.');return;}result=calculated;resultDoc=doc;const s=result.stats;status(`${s.compared} punti confrontati · ${s.outside} fuori intervallo.`,s.compared===0);$('[data-cmp-summary]').innerHTML=`<p><strong>RMS residui:</strong> ${esc(L.format(s.rms,result.unit,5))} · <strong>Scarto massimo:</strong> ${esc(L.format(s.maxAbsolute,result.unit,5))}${s.chi2!==null?' · χ² = '+esc(L.format(s.chi2))+' (nessun parametro stimato)':''}</p><p>${result.previousModelChanged?'Il modello è cambiato rispetto all’importazione; confronto ricalcolato, dati originali conservati. ':''}${result.channel?'':esc(result.warnings.join(' '))}</p>`+(result.channel?'<details><summary>Ipotesi del confronto</summary><p>'+esc(result.warnings.join(' '))+'</p></details>':'');
 drawPlots();
 $('.comparison-table').innerHTML='<table><thead><tr><th>X</th><th>Misura</th><th>Modello</th><th>u standard</th><th>Scarto</th><th>Scarto / u</th><th>Fase Δ°</th><th>Stato</th></tr></thead><tbody>'+result.rows.map(p=>'<tr>'+[L.format(p.x,result.xUnit,5),L.format(p.observed??p.y,result.unit,5),L.format(p.theory,result.unit,5),L.format(p.sigma,result.unit,5),L.format(p.residual,result.unit,5),L.format(p.z,'',4),L.format(p.phaseResidual,'°',4),p.status].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';for(const s of ['csv','report','png','svg','source'])$('[data-cmp-'+s+']').disabled=false;}
 function comparisonData(){
  const format=dataset.format,kind=format.kind;
  const currentCurve=D.currentKinds.includes(kind),charge=kind==='charge';
  const xUnit=currentCurve?'V':{time:'s',bode:'Hz',charge:'C',vtc:'Vpp',dc:['A','mA','µA'].includes(format.xUnit)?'A':'V'}[kind];
  const unit=currentCurve?'A':kind==='bode'?format.yUnit:kind==='vtc'?'Vpp':'V';
  return result??{xUnit,unit,kind,curve:[],channel:D.channelLabel(format),rows:(dataset.points??D.parse(dataset.raw,format).points).map(row=>({
    ...row,observed:charge&&row.baseline!==undefined?row.y-row.baseline:row.y,residual:null
  }))};
 }
 function tableSpec(){
  if(!dataset||!sameContext()||(result&&C.stamp(current())!==result.modelStamp))return null;
  const {rows,kind}=comparisonData(),format=dataset.format;
  const yUnit=kind==='vtc'?(['Vpp','mVpp'].includes(format.yUnit)?format.yUnit:'Vpp'):format.yUnit;
  const fitAt=row=>fit&&row.x>=fit.from&&row.x<=fit.to&&(kind!=='diodeIV'||row.observed>0)?fit.predict(row.x):null;
  return {title:dataset.name,xUnit:format.xUnit,yUnit,xScale:D.X[format.xUnit],yScale:D.Y[yUnit],
   rows:fit?rows.map(row=>({...row,estimated:fitAt(row)})):rows,
   hasFit:Boolean(fit),hasModel:rows.some(row=>Number.isFinite(row.theory)),hasResidual:rows.some(row=>Number.isFinite(row.z))};
 }
 function drawPlots(){
  if(!dataset||!sameContext())return;
  const data=comparisonData(),kind=data.kind,diode=kind==='diodeIV',charge=kind==='charge',model=Boolean(result);
  const chart=E.chartData(data);
  const fitUnit=charge?'pC':diode?'V':'Vpp';
  const fitToggle=$('[data-cmp-fit]'),limitInput=$('[data-cmp-fit-max]'),fitNote=$('[data-cmp-fit-note]');
  limitInput.disabled=!fitToggle.checked;fitNote.textContent='';fit=null;
  if(!fitControls.hidden&&fitToggle.checked){
   try{
    const limit=limitInput.value.trim()?Number(limitInput.value.trim().replace(',','.')):Infinity;
    if(!(limit>0))throw Error('Indica un limite positivo in '+fitUnit+'.');
    const inputs=(diode?data.rows.filter(row=>row.observed>0):data.rows).map(row=>({x:row.x,
      y:diode?Math.log(row.observed):row.observed,sigma:diode?row.sigma/row.observed:row.sigma}));
    fit=window.LabMeasurements.linearFit(inputs,charge?limit*1e-12:limit);
    if(dataset.format.independent&&fit.weighted){
      fit.chi2=inputs.filter(row=>row.x>=fit.from&&row.x<=fit.to)
        .reduce((sum,row)=>sum+((row.y-fit.predict(row.x))/row.sigma)**2,0);
    }
    if(diode){
      const logPredict=fit.predict;fit.predict=x=>Math.exp(logPredict(x));
    }
    const summary=diode?'pendenza '+L.format(fit.slope,'V⁻¹',5)+' · intercetta ln(I/A) '+L.format(fit.intercept,'',5):
      'pendenza '+L.format(fit.slope,charge?'V/C':'V/V',5)+' · intercetta '+L.format(fit.intercept,'V',5);
    fitNote.textContent=(fit.weighted?'Fit pesato':'Fit non pesato')+' · '+fit.count+' punti · '+summary+'.';
   }catch(error){fitNote.textContent=error.message;}
  }
  const drawable=!diode||data.rows.some(row=>row.observed>0)||model;
  for(const name of ['png','svg','source'])$('[data-cmp-'+name+']').disabled=!drawable;
  if(!drawable){plot.clear();residual.clear();residualNote.textContent='La scala logaritmica richiede correnti positive.';return;}
  const axes={logX:kind==='bode',xUnit:data.xUnit,xLabel:({bode:'Frequenza',time:'Tempo',charge:'Carica iniettata',vtc:'Ampiezza di ingresso',diodeIV:'Tensione sul diodo',mosOutput:'Tensione drain–source',mosTransfer:'Tensione gate–source',dc:'Valore della sorgente'}[kind]||'Grandezza di ingresso'),yUnit:data.unit};
  const yLabel=data.channel||({bode:'Modulo del guadagno',vtc:'Ampiezza di uscita',charge:'Picco rispetto alla baseline',diodeIV:'Corrente del diodo',mosOutput:'Corrente di drain',mosTransfer:'Corrente di drain'}[kind]||'Tensione di uscita');
  const overlay=fit?chart.overlay.concat([fit.from,fit.to].map(x=>({x,fit:fit.predict(x)}))).sort((a,b)=>a.x-b.x):chart.overlay;
  plot.set({...axes,yLabel,data:overlay,series:[
   {key:'observed',label:charge?'Picchi misurati − baseline':'Misure sperimentali',color:'#397ba5',points:true,line:false,sigmaKey:'sigma'},
   ...(fit?[{key:'fit',label:'Fit delle misure',color:'#b32932',sparse:true}]:[]),
   ...(model?[{key:'prediction',label:'Modello Circuit Lab',color:'#244d88',sparse:true,dash:fit?'6 4':undefined}]:[])
  ],logY:diode,noZero:kind==='bode'&&data.unit==='dB'});
  const residuals=chart.residual.map(row=>({...row,fitResidual:fit&&(!diode||row.observed>0)&&row.x>=fit.from&&row.x<=fit.to?row.observed-fit.predict(row.x):null}));
  const references=[...(model?[{key:'residual',label:'Misura − modello',color:'#244d88',role:'model'}]:[]),
   ...(fit?[{key:'fitResidual',label:'Misura − fit',color:'#b32932',role:'fit'}]:[])];
  if(!references.length){residual.clear();residual.svg.parentElement.hidden=true;residual.controls.hidden=true;residualNote.textContent='';return;}
  const config=window.LabPlot.residualConfig(residuals,references,{...axes,requireNormalized:true,xRange:plot.domain.map(plot.fromDomain)});
  const hasResiduals=config.data.some(row=>references.some(ref=>Number.isFinite(row[ref.key])));
  if(hasResiduals)residual.set(config);else residual.clear();
  residual.svg.parentElement.hidden=!hasResiduals;
  residual.controls.hidden=!hasResiduals;
  const note=hasResiduals?config.note.replace(/^Residui divisi per l’incertezza standard della misura\.\s*/,''):config.note;
  residualNote.replaceChildren(document.createTextNode(note));
  if(!hasResiduals&&!data.rows.some(row=>row.sigma>0)){
   const edit=document.createElement('button');edit.type='button';edit.textContent='Imposta colonna u';
   edit.addEventListener('click',()=>wizard?.show(1));residualNote.append(edit);
  }
 }
 function graphExport(){
  if(!dataset||!sameContext()||!plot.data.length||(result&&C.stamp(current())!==result.modelStamp))return null;
  const doc=resultDoc||current(),circuit=doc.mode==='free'?doc.name:L.CATALOG.find(entry=>entry.id===doc.experiment)?.name;
  const kind=dataset.format.kind,diode=kind==='diodeIV',p=exporter.parameter;
  const statistic=fit?.chi2??null,stats=result?.stats;
  const name=$('[data-cmp-graph-title]')?.value.trim();
  const xLabel=$('[data-cmp-graph-x]')?.value.trim(),yLabel=$('[data-cmp-graph-y]')?.value.trim();
  const plots=[{svg:plot.svg,plot,series:plot.config.series,xLabel,yLabel}];
  if(residual.series.length)plots.push({svg:residual.svg,plot:residual,series:residual.config.series,xLabel,residual:true});
  const fitRange=fit&&{id:'fit-range',label:'Intervallo del fit',
   text:'Intervallo del fit = '+[fit.from,fit.to].map(value=>L.format(value,plot.config.xUnit,5)).join(' – ')};
  return {title:name||dataset.name+' · '+circuit,name:'confronto-misure-modello',plots,parameters:[
   ...(fit?[p('slope','Pendenza del fit',fit.slope,diode?'V⁻¹':kind==='charge'?'V/C':'V/V'),
    p('intercept',diode?'Intercetta ln(I/A) del fit':'Intercetta del fit',fit.intercept,diode?'':kind==='vtc'?'Vpp':'V'),
    fitRange,p('fit-count','Punti inclusi nel fit',fit.count),
    p('chi2',diode?'χ² del fit semilogaritmico':'χ² del fit',statistic),
    p('reduced-chi2','χ²/ν del fit',statistic===null?null:statistic/(fit.count-2)),p('df','ν del fit',fit.count-2)]:[]),
   p('model-count','Punti confrontati col modello',stats?.compared),
   p('model-rms','RMS degli scarti dal modello',stats?.rms,result?.unit),
   p('model-chi2','χ² del confronto col modello',stats?.chi2)]};
 }
 for(const field of [$('[data-cmp-fit]'),$('[data-cmp-fit-max]')])field.addEventListener('change',()=>{if(dataset)drawPlots();});
 dialog.addEventListener('click',async e=>{const target=e.target;try{if(target.closest('[data-cmp-close]')){dialog.close();return;}requireContext();if(target.closest('[data-cmp-import]')){const doc=current(),candidate={...D.parse(rawValue(),options()),name:$('[data-cmp-name]').value.trim()||'I miei dati',conditions:$('[data-cmp-conditions]').value,modelStamp:C.stamp(doc)},study=M.clone(doc.comparisonStudy||{version:1,records:{}});const recordKey=key(doc,candidate.format.kind,candidate.format.target);
 if(D.storesRawOnly(recordKey,candidate.format))delete candidate.points;
 study.records[recordKey]=candidate;D.validateStudy(study);commit(doc,study);if(precision){const option=$('[data-cmp-node]').selectedOptions[0];if(option&&!option.textContent.endsWith('dati salvati'))option.textContent+=' · dati salvati';}dataset=candidate;clearResult();$('[data-cmp-original]').disabled=false;status('Dati salvati per questa analisi. Non occorre importarli di nuovo: premi Confronta. Un nuovo salvataggio sostituisce la tabella di questa analisi.');drawPlots();}if(target.closest('[data-cmp-run]'))await calculate();if(target.closest('[data-cmp-source]'))exporter.showSource(graphExport(),exportChoices);if(target.closest('[data-cmp-png],[data-cmp-svg]')){
  const spec=graphExport();
  if(!spec)throw Error('Calcola il confronto o il fit prima di esportare.');
  await exporter.save(spec.plots,spec.title,spec.name,target.closest('[data-cmp-svg]')?'svg':'png',exporter.settings(exportChoices,spec));
 }if(target.closest('[data-cmp-original]')&&dataset)window.circuitEditor.download(dataset.raw,'text/csv',dataset.name+'-originale.csv');if(target.closest('[data-cmp-csv]')||target.closest('[data-cmp-report]')){if(!result||C.stamp(current())!==result.modelStamp)throw Error('Il modello è cambiato: ricalcola il confronto.');if(target.closest('[data-cmp-csv]'))window.circuitEditor.download(E.csv(result),'text/csv','confronto-misure-modello.csv');else{const model=resultDoc.mode==='free'?resultDoc:L.circuit(resultDoc),info=window.ModelInfo.describe(model);window.circuitEditor.download(E.report(result,dataset,resultDoc,info),'text/html','confronto-misure-modello.html');}}}catch(error){if(error.name==='AbortError')return;status(error.message,true);if(target.closest('[data-cmp-run]')&&dataset&&sameContext())drawPlots();}});
 $('[data-cmp-reference]').addEventListener('change',()=>{baselineControls();clearResult();dataset=null;status('Riferimento modificato: verifica e salva le colonne prima del confronto.');});
 $('[data-cmp-kind]').addEventListener('change',event=>{fileTicket++;loadKind(event);try{detectInstrument();}catch(e){status(e.message,true);}});
 $('[data-cmp-file]').addEventListener('change',async()=>{const ticket=++fileTicket;try{const file=$('[data-cmp-file]').files[0];if(file){if(file.size>200000)throw Error('CSV ammesso fino a 200 kB.');const raw=await file.text();if(ticket!==fileTicket||!dialog.isConnected)return;setRaw(raw);$('[data-cmp-name]').value=file.name.slice(0,120);dataset=null;$('[data-cmp-original]').disabled=true;clearResult();detectInstrument();status(wasInstrument?'Traccia Tektronix riconosciuta: controlla l’anteprima, poi salva.':'File letto: scegli colonne e unità, poi controlla e salva.');}}catch(e){if(ticket===fileTicket)status(e.message,true);}finally{if(ticket===fileTicket)$('[data-cmp-file]').value='';}});
 $('[data-cmp-node]')?.addEventListener('change',()=>{loadKind({type:'change',reuse:true});try{detectInstrument();}catch(e){status(e.message,true);}});
 $('[data-cmp-bridge]')?.addEventListener('change',()=>{
  clearResult();dataset=null;
  if(paired()&&$('[data-cmp-y]').value===$('[data-cmp-subtract]').value)$('[data-cmp-y]').value='3';
  bridgeControls();
  try{detectInstrument();status('Verifica le colonne e salva il confronto.');}catch(e){status(e.message,true);}
 });
 for(const input of dialog.querySelectorAll('input,textarea,select'))if(!input.closest('[data-plot-export-options],.comparison-fit-controls')&&!input.matches('[data-cmp-kind],[data-cmp-file],[data-cmp-node],[data-cmp-bridge]'))input.addEventListener('input',()=>{fileTicket++;clearResult();dataset=null;status('Impostazioni modificate: controlla e salva prima del confronto.');$('[data-cmp-original]').disabled=true;if(input.matches('[data-cmp-raw]'))try{detectInstrument();}catch(e){status(e.message,true);}});
 function changed(){
  if(!sameContext()){
   fileTicket++;clearResult();status('Pannello di un’altra esperienza: torna al circuito indicato o chiudi e riaprilo. Bozza conservata.',true);
  }else if(result&&C.stamp(current())!==result.modelStamp){
   clearResult();status('Il circuito è cambiato: dati conservati, confronto da ricalcolare.');drawPlots();
  }else status('Circuito del pannello attivo.');
  wizard?.refreshGraph();wizard?.refreshTable();
 }
 for(const event of ['guided-lab-state','circuit-lab-document','circuit-lab-mode'])document.addEventListener(event,changed);dialog.addEventListener('close',()=>{fileTicket++;revision++;tasks.cancel();plot.destroy();residual.destroy();for(const event of ['guided-lab-state','circuit-lab-document','circuit-lab-mode'])document.removeEventListener(event,changed);dialog.remove();});
 if(precision){
   const select=$('[data-cmp-node]'),byProbe={'R2:a':'v2','U2:out':'aux'};
   const records=initial.comparisonStudy?.records||{};
   for(const option of select.options)if(records[key(initial,'time',option.value)])option.textContent+=' · dati salvati';
   select.value=byProbe[params.bench?.channels?.[1]?.target]||(records[key(initial,'time','')]?'':Object.keys(D.channels).find(channel=>records[key(initial,'time',channel)])||'');
 }
 const analysis=initial.mode==='free'?initial.settings.analysis:initial.analysis;$('[data-cmp-kind]').value=D.xUnits(analysis).length?analysis:'time';loadKind();detectInstrument();if(dataset){status('Dati salvati per questa analisi.');drawPlots();}wizard=window.ComparisonWizard?.install(dialog,{saved:Boolean(dataset),tableSpec,hasPlot:()=>plot.data.length>0,previewGraph:()=>{
  const spec=graphExport();
  if(!spec)throw Error('Grafico da aggiornare. Torna al confronto e ricalcola.');
  const content=exportChoices.querySelector('[data-plot-content]');
  const available=spec.plots.some(item=>item.residual);
  const residualChoice=[...content.options].find(option=>option.value==='all');residualChoice.disabled=!available;
  $('[data-cmp-export-residual-hint]').textContent=available?'':'Residui disponibili dopo il confronto con un riferimento e con una colonna u valida.';
  return exporter.build(spec.plots,spec.title,exporter.settings(exportChoices,spec));
 },validate:()=>D.parse(rawValue(),options()),dirty:()=>{clearResult();dataset=null;$('[data-cmp-original]').disabled=true;status('Colonne o unità modificate: salva i dati prima del confronto.');}});(window.StudentDock?.open(dialog)||dialog.showModal());
 if(dataset)$("[data-cmp-run]").click();
}
 document.addEventListener('click',e=>{if(e.target.closest('[data-open-comparison]'))open();});window.MeasurementComparison={open};
})();
