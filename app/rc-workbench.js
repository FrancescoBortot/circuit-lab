(() => {
  'use strict';
  const A=window.RCAnalysis,M=window.LabModel,$=id=>document.getElementById(id),F=M.format,copy=M.clone;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function adapter(){
    const e=window.circuitEditor;
    return e.active?{getAC:()=>e.doc.acStudy,saveAC:s=>{e.doc.acStudy=copy(s);e.persist();},get:()=>e.doc.rcStudy,save:s=>{e.doc.rcStudy=copy(s);e.persist();},snapshot:()=>e.snapshot(),free:true}:{getAC:()=>window.GuidedLab.getACStudy(),saveAC:s=>window.GuidedLab.setACStudy(s),get:()=>window.GuidedLab.getRCStudy(),save:s=>window.GuidedLab.setRCStudy(s),snapshot:()=>window.GuidedLab.snapshot(),free:false};
  }
  function context(owner){
    const text=owner.snapshot();if(!text)throw new Error('Correggi il valore indicato nel circuito prima di aprire l’analisi RC.');
    return window.StudyContext.build(text);
  }

  let contextTasks,contextTicket=0;
  const waitDialog=document.createElement('dialog');waitDialog.id='contextProgress';waitDialog.innerHTML='<h2>Preparazione delle misure</h2><p>Calcolo locale del transitorio e del Bode…</p><button class="button" id="contextCancel">Annulla</button>';document.body.append(waitDialog);
  const cancelContext=()=>contextTasks?.cancel();$('contextCancel').addEventListener('click',cancelContext);waitDialog.addEventListener('cancel',event=>{event.preventDefault();cancelContext();});
  async function prepare(owner){
    const text=owner.snapshot();if(!text)throw new Error('Correggi il valore indicato nel circuito prima di aprire le misure.');
    contextTasks??=new window.CircuitTasks();const ticket=++contextTicket;if(!waitDialog.open)waitDialog.showModal();
    try{return await contextTasks.run('context',{text});}finally{if(ticket===contextTicket&&waitDialog.open)waitDialog.close();}
  }

  const field=(id,label,value='',hint='')=>`<label class="rc-field" for="${id}"><span>${label}</span><input id="${id}" type="text" inputmode="decimal" value="${esc(value)}" autocomplete="off">${hint?'<small>'+hint+'</small>':''}</label>`;
  class RCWorkbench{
    constructor(){
      this.dialog=document.createElement('dialog');this.dialog.id='rcDialog';this.dialog.className='rc-workbench';this.dialog.setAttribute('aria-labelledby','rcTitle');
      this.dialog.innerHTML=`<header class="rc-header rc-analysis-header"><div><span>LABORATORIO · ANALISI LOCALE</span><h2 id="rcTitle">Misura e interpreta il circuito RC.</h2><p>Una curva, il suo modello e i residui. Dati e ipotesi rimangono visibili.</p><nav class="rc-analysis-nav" aria-label="Analisi RC"><button aria-current="page">Tempo · τ e fit</button><button data-open-ac>Frequenza · Bode</button></nav></div><button class="icon-button" id="rcClose" aria-label="Chiudi analisi RC">×</button></header>
      <div class="rc-body"><aside class="rc-controls" aria-label="Impostazioni dell’analisi RC"><div class="rc-source-tabs" role="group" aria-label="Origine dei dati"><button data-rc-source="simulation" aria-pressed="true">Simulazione</button><button data-rc-source="experiment" aria-pressed="false">Dati sperimentali</button></div><p id="rcSourceInfo" class="rc-hint"></p>
      <div id="rcSimulationControls"><label class="rc-field" for="rcSegment"><span>Tratto del transitorio</span><select id="rcSegment"></select></label></div>
      <div id="rcExperimentalControls" hidden><details id="rcImportDetails" class="rc-import"><summary>Inserisci o apri dati CSV</summary><div class="rc-import-actions"><button class="button" id="rcChooseCSV">Apri CSV</button><button class="button" id="rcDemo">Prova un esempio</button></div><label class="rc-field" for="rcDatasetName"><span>Nome dei dati</span><input id="rcDatasetName" maxlength="120" value="Dati sperimentali"></label><label class="rc-field" for="rcRaw"><span>Tabella da analizzare</span><textarea id="rcRaw" spellcheck="false" maxlength="200000" placeholder="tempo_ms; tensione_V; uV_V&#10;0; 5; 0,01&#10;0,5; 3,03; 0,01"></textarea><small>Da 6 a 4 000 punti per il fit. Nessun caricamento esterno.</small></label>
      <div class="rc-two"><label class="rc-field">Separatore<select id="rcDelimiter"><option value="auto">Automatico</option><option value=";">Punto e virgola</option><option value=",">Virgola</option><option value="tab">Tab</option></select></label><label class="rc-field">Decimali<select id="rcDecimal"><option value=",">Virgola o punto</option><option value=".">Punto</option></select></label></div>
      <div class="rc-two"><label class="rc-field">Unità tempo CSV<select id="rcInputTime"><option value="ms">ms</option><option value="s">s</option><option value="us">µs</option></select></label><label class="rc-field">Unità tensione CSV<select id="rcInputVoltage"><option value="V">V</option><option value="mV">mV</option></select></label></div>
      <label class="rc-field">Intestazione<select id="rcHeader"><option value="auto">Riconosci automaticamente</option><option value="yes">Prima riga = nomi</option><option value="no">Tutte le righe sono dati</option></select></label>
      <label class="rc-field">Colonna tempo<select id="rcTimeColumn"></select></label><label class="rc-field">Colonna tensione<select id="rcVoltageColumn"></select></label><label class="rc-field">Colonna u(V) standard<select id="rcSigmaColumn"><option value="">Nessuna</option></select></label><p id="rcPreview" class="rc-hint"></p><button class="button" id="rcUseData">Controlla e usa questi dati</button></details>
      ${field('rcCommonSigma','u(V) comune, in V','','Facoltativa. Standard, indipendente tra punti; non usata se il CSV contiene u(V).')}</div>
      <section class="rc-form-section"><div class="rc-section-heading"><h3>Intervallo del fit</h3><select id="rcTimeUnit" aria-label="Unità dell’intervallo"><option value="ms">ms</option><option value="s">s</option><option value="us">µs</option></select></div><div class="rc-two">${field('rcFrom','Inizio')}${field('rcTo','Fine')}</div><p class="rc-hint">Vengono usati i campioni originali nell’intervallo, senza inventare nuovi punti di misura.</p></section>
      <section class="rc-form-section"><h3>Modello della curva</h3><p class="rc-formula">V(t) = V∞ + A · exp[−(t − t₀)/τ]</p><label class="rc-field">Metodo<select id="rcMethod"><option value="voltage">Fit delle tensioni</option><option value="log">Retta dei logaritmi</option></select></label><label class="rc-field">Valore finale V∞<select id="rcFinalMode"><option value="fit">Stima dal fit</option><option value="fixed">Valore noto</option></select></label>${field('rcFinalValue','V∞ noto, in V',0)}<p class="rc-hint">t₀ coincide con il primo campione del tratto. Il fit logaritmico richiede V∞ noto.</p></section>
      <details class="rc-reference"><summary>R, C e incertezze del confronto</summary><label class="rc-field">Origine di R e C<select id="rcReferenceKind"><option value="nominal">Valori nominali</option><option value="measured">Valori misurati</option></select></label><div class="rc-two">${field('rcR','R (kΩ)')}${field('rcC','C (nF)')}${field('rcUR','u(R) (kΩ)')}${field('rcUC','u(C) (nF)')}</div><p class="rc-hint">Questi valori servono al confronto e non modificano il circuito. u(R), u(C) sono standard; vuoto significa non disponibile, 0 significa assunto esatto.</p>${field('rcRho','ρ(R,C) · facoltativo','','Da −1 a 1. Vuoto: usa solo l’eventuale ipotesi di indipendenza.')}<label class="rc-check"><input type="checkbox" id="rcIndependent">Fit indipendente da R/C; R e C indipendenti se ρ è vuoto</label></details>
      <details id="rcAlignment"><summary>Confronto con la simulazione</summary><label class="rc-check"><input type="checkbox" id="rcOverlay">Sovrapponi la simulazione</label>${field('rcDeltaTime','Traslazione Δt (ms)',0)}${field('rcDeltaVoltage','Traslazione ΔV (V)',0)}<p class="rc-hint">Si sposta solo la curva simulata: Vsim(t − Δt) + ΔV. I dati originali restano invariati.</p></details>
      </aside>
      <section class="rc-output" aria-label="Risultati dell’analisi RC"><button class="rc-return-settings" id="rcReturnSettings">↑ Modifica impostazioni</button><p id="rcContextNote" class="rc-context-note"></p><p id="rcError" class="rc-error" role="alert" hidden></p>${window.FitRange.markup('rcFit')}<div id="rcEmptyResult" class="rc-empty-result"><strong>Dalla previsione alla misura di τ.</strong><p>1. Scegli simulazione o dati misurati.<br>2. Seleziona un tratto di sola carica o scarica e calcola il fit.<br>3. Confronta τ e i residui, poi prosegui alla relazione.</p><details><summary>Cosa mi aspetto da una RC?</summary><p>Per un RC ideale a un polo, τ = R·C. Dopo una τ la differenza dal valore finale scende al 36,8%: la carica ha percorso circa il 63,2% del salto. Aumentando R o C la risposta rallenta.</p><p>Generatore, oscilloscopio e sonde possono modificare la risposta. Il pannello distingue R·C dai riferimenti del circuito e dal fit.</p></details></div><div id="rcResult" hidden><div id="rcMetrics" class="rc-metrics"></div><div id="rcFitWarnings" class="rc-fit-warnings" role="status"></div>
      <section class="rc-chart"><div class="rc-chart-heading"><h3 id="rcCurveTitle">Tensione e fit</h3><label><input id="rcLogPlot" type="checkbox">Vista logaritmica</label></div><div id="rcLegend" class="rc-legend"></div><p id="rcLogNotice" class="rc-log-notice" hidden></p><div class="rc-chart-area"><svg id="rcFitPlot" tabindex="0" role="img" aria-label="Curva RC con fit e dati"></svg></div><p id="rcCurveReadout" class="rc-chart-readout"></p></section>
      <section class="rc-chart rc-residual-chart"><div class="rc-chart-heading"><h3>Residui</h3><select id="rcResidualKind" aria-label="Tipo di residui"><option value="both" selected>Fit e simulazione</option><option value="fit">Dati − fit</option><option value="simulation">Dati − simulazione</option></select></div><div class="rc-chart-area"><svg id="rcResidualPlot" tabindex="0" role="img" aria-label="Residui dell’analisi RC"></svg></div><p id="rcResidualNote" class="rc-chart-readout"></p><p id="rcResidualReadout" class="rc-chart-readout"></p></section>
      <div class="rc-comparison"><h3>Confronto tra metodi</h3><div class="rc-table-scroll"><table><thead><tr><th>Metodo</th><th>Valore</th><th>u standard</th><th>Riferimento</th></tr></thead><tbody id="rcComparisonRows"></tbody></table></div><p id="rcCompatibility" class="rc-hint"></p></div><details class="rc-method-notes"><summary>Come leggere precisione e incertezze</summary><p>Le barre indicano le u(V) fornite, non tolleranze dei componenti. Il fit tratta i tempi come esatti e gli errori di tensione come indipendenti. L’incertezza dei parametri è una stima locale del modello, senza contributi sistematici o u(V∞) quando V∞ è fissato. Senza u(V) non vengono inventate incertezze sperimentali.</p><p>RMS dei residui e R² descrivono gli scarti: da soli non dimostrano che il circuito abbia un solo polo. La lettura al 36,8% usa il valore finale del modello scelto ed è quindi correlata al fit se V∞ è stimato.</p><p>Per R·C, la propagazione usa ρ(R,C) quando dichiarato oppure l’ipotesi di indipendenza. Il confronto normalizzato è disponibile soltanto se sono fornite le incertezze e dichiarata l’indipendenza. La vista logaritmica mostra ln(|V − V∞| / 1 V).</p></details></div></section></div>
      <footer class="rc-footer"><div class="rc-action-status"><button class="button primary rc-compute" id="rcCompute">Calcola il fit</button><span id="rcSaveNote" role="status">Calcoli sul dispositivo · nessun invio di dati</span></div><div class="rc-exports"><details class="rc-file-exports"><summary>CSV e grafico</summary><div><button class="button" id="rcExportSummary" disabled>CSV misure</button><button class="button" id="rcExportPoints" disabled>CSV dati e residui</button><button class="button" id="rcExportSVG" disabled>SVG grafico</button></div></details><button class="button primary" id="rcContinue" disabled>Bilancio e relazione →</button></div></footer><input id="rcCSVFile" type="file" accept=".csv,.txt,text/csv,text/plain" hidden>`;
      document.body.append(this.dialog);
      const ids=['rcFrom','rcTo'],factor=()=>A.UNITS[$('rcTimeUnit').value];
      this.range=new window.FitRange('rcFit',{
        fields:ids.map($),read:()=>ids.map(id=>{try{return this.value(id)*factor();}catch{return NaN;}}),
        write:(i,time)=>{$(ids[i]).value=time/factor();},
        format:time=>F(time,'s',5),
        commit:()=>{this.markDirty();this.calculate();}
      });
      this.plot=new window.LabPlot($('rcFitPlot'),p=>$('rcCurveReadout').textContent='t = '+F(p.x,'s',4)+' · V = '+F(p.originalY,'V',4)+' · fit = '+F(this.fit?.predict(p.x),'V',4));this.plot.controls.hidden=true;
      this.resPlot=new window.LabPlot($('rcResidualPlot'),p=>$('rcResidualReadout').textContent='t = '+F(p.x,'s',4)+' · '+this.resPlot.series.map(trace=>trace.label+' = '+F(p[trace.key],this.resPlot.config.yUnit,4)).join(' · '));this.resPlot.controls.hidden=true;this.bind();
    }
    async open({recalculate=false}={}){
      this.cancelPending();
      try{this.owner=adapter();this.ctx=await prepare(this.owner);}catch(e){if(e.name!=='AbortError')window.circuitEditor.note(e.message,true);return;}
      const old=this.owner.get();this.state=old?copy(old):{version:1,source:this.ctx.points.length?'simulation':'experiment',method:'voltage',finalMode:'fit',finalValue:0,from:null,to:null,segment:0,timeUnit:'ms',commonSigma:null,reference:{R:this.ctx.reference?.R??null,C:this.ctx.reference?.C??null,uR:null,uC:null,kind:'nominal',independent:false},dataset:null,deltaTime:0,deltaVoltage:0,overlay:false,logPlot:false,stamp:''};
      this.dirty=true;this.fit=null;this.resultRows=[];$('rcResult').hidden=true;$('rcEmptyResult').hidden=false;$('rcError').hidden=true;this.disableExports();this.populate();(window.StudentDock?.open(this.dialog)||this.dialog.showModal());if(recalculate&&old)this.calculate();
    }
    populate(){
      const s=this.state,parts=this.ctx.parts||[];
      if(!parts.length)s.source='experiment';s.segment=Math.min(s.segment,Math.max(0,parts.length-1));
      if(!s.stamp&&parts.length>1)s.segment=parts.length-1;
      $('rcSegment').innerHTML=parts.map((p,i)=>`<option value="${i}">Tratto ${i+1} · ${F(p[0].x,'s')}–${F(p.at(-1).x,'s')} · ${p.at(-1).y<p[0].y?'discesa':'salita'}</option>`).join('');$('rcSegment').value=s.segment;
      for(const[id,value]of [['rcMethod',s.method],['rcFinalMode',s.finalMode],['rcFinalValue',s.finalValue],['rcTimeUnit',s.timeUnit],['rcCommonSigma',s.commonSigma??''],['rcReferenceKind',s.reference.kind],['rcR',s.reference.R===null?'':s.reference.R/1e3],['rcC',s.reference.C===null?'':s.reference.C/1e-9],['rcUR',s.reference.uR===null?'':s.reference.uR/1e3],['rcUC',s.reference.uC===null?'':s.reference.uC/1e-9],['rcDeltaTime',s.deltaTime*1e3],['rcDeltaVoltage',s.deltaVoltage]])$(id).value=value;
      $('rcRho').value=s.reference.rho??'';$('rcIndependent').checked=s.reference.independent;$('rcOverlay').checked=s.overlay;$('rcLogPlot').checked=s.logPlot;
      if(s.dataset){this.setRaw(s.dataset.raw);$('rcDatasetName').value=s.dataset.name;$('rcInputTime').value=s.dataset.timeUnit;$('rcInputVoltage').value=s.dataset.voltageUnit;const f=s.dataset.format;if(f){$('rcDelimiter').value=f.delimiter==='\t'?'tab':f.delimiter;$('rcDecimal').value=f.decimal;$('rcHeader').value=f.header?'yes':'no';}}
      else{this.setRaw('');$('rcDatasetName').value='Dati sperimentali';}
      this.preview();if(s.dataset?.format){$('rcTimeColumn').value=s.dataset.format.timeColumn;$('rcVoltageColumn').value=s.dataset.format.voltageColumn;$('rcSigmaColumn').value=s.dataset.format.sigmaColumn??'';}
      this.sourceControls(false);this.finalControls();$('rcContextNote').textContent=(s.stamp&&s.stamp!==this.ctx.stamp&&s.stamp!==this.ctx.legacyStamp?'Il circuito è cambiato dall’ultima analisi: ricontrolla intervallo e riferimenti. ':'')+(this.ctx.notice||'Analisi di V(OUT) rispetto a massa.');$('rcSaveNote').textContent='Calcoli sul dispositivo · premi Calcola per conservare le impostazioni.';
    }
    points(){return this.state.source==='simulation'?(this.ctx.parts?.[Number($('rcSegment').value)]||[]):(this.state.dataset?.points||[]);}
    sourceControls(reset){
      const experiment=this.state.source==='experiment';document.querySelectorAll('[data-rc-source]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.rcSource===this.state.source));b.disabled=b.dataset.rcSource==='simulation'&&!this.ctx.points.length;});$('rcExperimentalControls').hidden=!experiment;$('rcSimulationControls').hidden=experiment;$('rcAlignment').hidden=!experiment||!this.ctx.points.length;
      if(!experiment){$('rcDeltaTime').value=0;$('rcDeltaVoltage').value=0;$('rcOverlay').checked=false;}
      $('rcSourceInfo').textContent=experiment?(this.state.dataset?this.state.dataset.name+' · '+this.state.dataset.points.length+' punti originali':'Inserisci una tabella o prova i dati sintetici di esempio.'):'V(OUT) della simulazione attuale. Scegli un tratto senza commutazioni.';
      $('rcImportDetails').open=experiment&&!this.state.dataset;$('rcCommonSigma').disabled=Boolean(this.state.dataset?.points[0]?.sigma!==undefined);
      const points=this.points();if(reset||this.state.from===null||this.state.to===null){this.state.from=points[0]?.x??null;this.state.to=points.at(-1)?.x??null;}
      const f=A.UNITS[$('rcTimeUnit').value];$('rcFrom').value=this.state.from===null?'':Number((this.state.from/f).toPrecision(10));$('rcTo').value=this.state.to===null?'':Number((this.state.to/f).toPrecision(10));
      this.range.update(experiment?points:[]);
    }
    finalControls(){const log=$('rcMethod').value==='log';if(log)$('rcFinalMode').value='fixed';$('rcFinalMode').disabled=log;$('rcFinalValue').disabled=$('rcFinalMode').value==='fit';}
    rawValue(){return this.originalRaw!==undefined&&$('rcRaw').value===this.displayedRaw?this.originalRaw:$('rcRaw').value;}
    setRaw(text){this.originalRaw=text;$('rcRaw').value=text;this.displayedRaw=$('rcRaw').value;}
    preview(){
      for(const id of ['rcDelimiter','rcDecimal','rcHeader','rcInputTime','rcInputVoltage','rcTimeColumn','rcVoltageColumn','rcSigmaColumn'])$(id).disabled=false;

      if(!$('rcRaw').value.trim()){for(const id of ['rcTimeColumn','rcVoltageColumn'])$(id).innerHTML='';$('rcSigmaColumn').innerHTML='<option value="">Nessuna</option>';$('rcUseData').disabled=true;$('rcPreview').textContent='Incolla i punti oppure scegli un file sul dispositivo.';return;}
      try{const instrument=A.instrumentTable(A.rows(this.rawValue()));if(instrument){$('rcDelimiter').value=',';$('rcDecimal').value='.';$('rcHeader').value='no';$('rcInputTime').value='s';$('rcInputVoltage').value='V';}const p=A.rows(this.rawValue(),$('rcDelimiter').value==='tab'?'\t':$('rcDelimiter').value),labels=instrument?instrument.labels:p.rows[0],old=[$('rcTimeColumn').value,$('rcVoltageColumn').value,$('rcSigmaColumn').value];
        const html=labels.map((l,i)=>`<option value="${i}">${i+1} · ${esc(l.slice(0,35))}</option>`).join('');$('rcTimeColumn').innerHTML=html;$('rcVoltageColumn').innerHTML=html;$('rcSigmaColumn').innerHTML='<option value="">Nessuna</option>'+html;
        $('rcTimeColumn').value=old[0]!==''&&Number(old[0])<labels.length?old[0]:'0';$('rcVoltageColumn').value=old[1]!==''&&Number(old[1])<labels.length?old[1]:'1';$('rcSigmaColumn').value=old[2]!==''&&Number(old[2])<labels.length?old[2]:'';
        $('rcPreview').textContent=p.rows.length+' righe · '+labels.length+' colonne. Prima riga: '+labels.slice(0,3).join(' | ');$('rcUseData').disabled=false;
        if(instrument){$('rcTimeColumn').value='3';$('rcVoltageColumn').value='4';$('rcSigmaColumn').value='';$('rcPreview').textContent=A.instrumentSummary(instrument);for(const id of ['rcDelimiter','rcDecimal','rcHeader','rcInputTime','rcInputVoltage','rcTimeColumn','rcVoltageColumn','rcSigmaColumn'])$(id).disabled=true;}
      }catch(e){$('rcPreview').textContent=e.message;$('rcUseData').disabled=true;}
    }
    useData(demo=false){
      const previous=copy(this.state);
      try{
        if(demo){const p=A.demo();this.setRaw('tempo_ms;tensione_V;uV_V\n'+p.map(p=>[p.x*1000,p.y,p.sigma].join(';')).join('\n'));$('rcDatasetName').value='Dimostrazione · dati sintetici';$('rcDelimiter').value=';';$('rcDecimal').value='.';$('rcHeader').value='yes';$('rcInputTime').value='ms';$('rcInputVoltage').value='V';this.preview();$('rcTimeColumn').value='0';$('rcVoltageColumn').value='1';$('rcSigmaColumn').value='2';$('rcFinalMode').value='fit';$('rcMethod').value='voltage';this.finalControls();this.state.overlay=false;$('rcOverlay').checked=false;}
        const parsed=A.parseTable(this.rawValue(),{delimiter:$('rcDelimiter').value==='tab'?'\t':$('rcDelimiter').value,decimal:$('rcDecimal').value,header:$('rcHeader').value,timeUnit:$('rcInputTime').value,voltageUnit:$('rcInputVoltage').value,timeColumn:Number($('rcTimeColumn').value),voltageColumn:Number($('rcVoltageColumn').value),sigmaColumn:$('rcSigmaColumn').value===''?null:Number($('rcSigmaColumn').value)});
        const {points,timeUnit,voltageUnit,delimiter,decimal,header,timeColumn,voltageColumn,sigmaColumn}=parsed;
        this.state.dataset={points,name:$('rcDatasetName').value.trim().slice(0,120)||'Dati sperimentali',raw:this.rawValue(),timeUnit,voltageUnit,...(parsed.instrument?{instrument:parsed.instrument}:{}),format:{delimiter,decimal,header,timeColumn,voltageColumn,sigmaColumn}};this.state.source='experiment';this.sourceControls(true);$('rcImportDetails').open=false;this.markDirty();this.commit(this.readState());$('rcSaveNote').textContent='Dati conservati nel progetto. Ora scegli il modello e calcola il fit.';
      }catch(e){this.state=previous;this.sourceControls(false);this.error(e.message+' I dati precedenti sono conservati.');}
    }
    value(id,nullable=false){const s=$(id).value.trim();if(nullable&&!s)return null;return A.number(s,',');}
    readState(){
      const f=A.UNITS[$('rcTimeUnit').value],s={...copy(this.state),method:$('rcMethod').value,finalMode:$('rcFinalMode').value,finalValue:this.value('rcFinalValue'),from:this.value('rcFrom')*f,to:this.value('rcTo')*f,segment:Number($('rcSegment').value||0),timeUnit:$('rcTimeUnit').value,commonSigma:this.state.source==='experiment'&&!$('rcCommonSigma').disabled?this.value('rcCommonSigma',true):null,deltaTime:this.value('rcDeltaTime')/1000,deltaVoltage:this.value('rcDeltaVoltage'),overlay:$('rcOverlay').checked,logPlot:$('rcLogPlot').checked,stamp:this.ctx.stamp};
      if(s.to<=s.from)throw new Error('La fine del tratto deve essere maggiore dell’inizio.');
      const scale=(id,f)=>{const v=this.value(id,true);return v===null?null:v*f;};s.reference={R:scale('rcR',1e3),C:scale('rcC',1e-9),uR:scale('rcUR',1e3),uC:scale('rcUC',1e-9),kind:$('rcReferenceKind').value,independent:$('rcIndependent').checked,...($('rcRho').value.trim()?{rho:this.value('rcRho')}:{})};window.LocalProjects.checkRCStudy(s);return s;
    }
    commit(s){const text=this.owner.snapshot();if(!text)throw new Error('Correggi il valore indicato nel circuito.');window.LocalProjects.checkStudyUpdate(text,'rcStudy',s);this.owner.save(s);this.state=copy(s);}
    disableExports(){for(const id of ['rcExportSummary','rcExportPoints','rcExportSVG','rcContinue'])$(id).disabled=true;}
    cancelPending(){clearTimeout(this.fitTimer);this.generation=(this.generation||0)+1;$('rcCompute').disabled=false;$('rcCompute').textContent='Calcola il fit';}
    markDirty(){this.cancelPending();this.dirty=true;$('rcResult').hidden=true;$('rcEmptyResult').hidden=false;this.disableExports();$('rcSaveNote').textContent='Impostazioni modificate · ricalcola per aggiornare i risultati.';$('rcError').hidden=true;}
    error(message){$('rcError').textContent=message;$('rcError').hidden=false;this.disableExports();}
    calculate(){
      let s;try{s=this.readState();if(!this.points().length)throw new Error('Inserisci prima i dati da analizzare.');}catch(e){this.error(e.message);return;}
      const points=this.points().map(p=>({...p})),generation=this.generation;$('rcCompute').disabled=true;$('rcCompute').textContent='Calcolo locale…';$('rcError').hidden=true;
      this.fitTimer=setTimeout(()=>{if(generation!==this.generation||!this.dialog.open)return;try{
        const fit=A.fit(points,{...s,source:s.source}),ref=s.reference.R!==null&&s.reference.C!==null?A.reference(s.reference.R,s.reference.C,s.reference.uR,s.reference.uC,s.reference.rho??0):null;
        if((s.reference.R===null)!==(s.reference.C===null))throw new Error('Completa entrambi i valori R e C, oppure lascia entrambi vuoti.');
        this.fit=fit;this.ref=ref;this.cross=A.threshold(fit.residuals.map(p=>({x:p.x,y:p.y})),fit.finalValue);this.cutoff=A.cutoff(this.ctx.bode,this.ctx.dcGain);this.commit(s);this.dirty=false;this.render();if(matchMedia('(max-width:650px)').matches)document.querySelector('.rc-output').scrollIntoView({block:'start'});$('rcSaveNote').textContent='Analisi associata al progetto · conserva anche una copia JSON da Progetto e copie.';
      }catch(e){this.error(e.message);}finally{$('rcCompute').disabled=false;$('rcCompute').textContent='Calcola il fit';}},30);
    }
    render(){
      const f=this.fit,s=this.state;this.dirty=false;$('rcContextNote').textContent=(s.source==='simulation'?'Simulazione: V(OUT)':s.dataset.name)+' · '+(this.ctx.notice||'Confronto locale con un modello esponenziale.');$('rcResult').hidden=false;$('rcEmptyResult').hidden=true;
      $('rcMetrics').innerHTML=[['τ dal fit',F(f.tau,'s',5)],['u(τ)',f.uTau===null?'Non disponibile':F(f.uTau,'s',3)],['RMS residui',F(f.rms,'V',4)],['Punti del fit',String(f.count)]].map(([l,v])=>`<div><span>${l}</span><strong>${esc(v)}</strong></div>`).join('');
      const warnings=[...f.warnings];if(s.source==='simulation'&&!this.ctx.onePole)warnings.unshift('τ equivalente del tratto: questa rete non è stata identificata come un RC a un solo polo.');
      if(s.source==='experiment'&&s.overlay&&this.ctx.points.length){const missing=f.residuals.filter(p=>!Number.isFinite(this.simulationAt(p.x))).length;if(missing)warnings.push(missing+' punti senza corrispondenza temporale nella simulazione: non vengono estrapolati.');}
      if(this.cutoff?.count>1)warnings.push('Più attraversamenti del livello di taglio: viene riportato il primo discendente.');
      if(this.cross?.count>1)warnings.push('Più attraversamenti della soglia 1/e: viene riportato il primo.');
      if(s.reference.uR!==null&&s.reference.uC!==null&&!s.reference.independent&&s.reference.rho===undefined)warnings.push('u(R·C) non riportata: manca l’ipotesi di indipendenza di R e C.');
      $('rcFitWarnings').innerHTML=warnings.map(w=>'<p>'+esc(w)+'</p>').join('');
      this.resultRows=[['τ da R·C',this.ref?.tau??null,(s.reference.independent||s.reference.rho!==undefined)?this.ref?.uTau??null:null,s.reference.kind==='measured'?'R e C misurati':'R e C nominali'],['τ dal fit',f.tau,f.uTau,s.method==='log'?'Retta di ln(|V − V∞| / 1 V)':'Minimi quadrati sulle tensioni'],['τ dalla soglia 1/e',this.cross?.tau??null,null,'Interpolazione dei dati; V∞ '+(s.finalMode==='fit'?'stimato dal fit':'noto')],['f_c della simulazione',this.cutoff?.frequency??null,null,'−3,0103 dB dal guadagno DC; '+(this.owner.free?'Vout / sorgente':'Vout / V₁')],['τ equivalente da f_c',this.cutoff?.tau??null,null,'1/(2πf_c) della funzione di trasferimento indicata; può differire dal transitorio'],['τ del modello',this.ctx.reference?.tau??null,null,this.ctx.onePole?'Polo del transitorio del circuito':'Solo costante dominante, quando disponibile']];
      $('rcComparisonRows').innerHTML=this.resultRows.map(([label,v,u,note],i)=>`<tr><th>${label}</th><td>${v===null?'—':F(v,i===3?'Hz':'s',5)}</td><td>${u===null?'—':F(u,'s',3)}</td><td>${esc(note)}</td></tr>`).join('');
      const deltaU=s.reference.independent&&s.source==='experiment'&&this.ref&&this.ref.uTau!==null&&f.uTau!==null?Math.hypot(this.ref.uTau,f.uTau):null;
      $('rcCompatibility').textContent=deltaU>0?'Scarto normalizzato tra fit e R·C: '+F(Math.abs(f.tau-this.ref.tau)/deltaU,'',4)+' · assumendo indipendenza dei risultati.':'Per confrontare le incertezze servono u(V), u(R), u(C) e l’ipotesi di indipendenza. Senza questi dati vengono mostrati solo i valori.';
      const detail=document.createElement('p');detail.className='rc-fit-detail';detail.textContent='Intervallo effettivo: '+F(f.from,'s',5)+' → '+F(f.to,'s',5)+' · V∞ = '+F(f.finalValue,'V',5)+' · A = '+F(f.a,'V',5)+' · R² descrittivo = '+F(f.r2,'',5)+(f.reducedChi2===null?'':' · χ² / ν = '+F(f.reducedChi2,'',4)+' (ν = '+f.df+')');$('rcFitWarnings').append(detail);
      const simAvailable=s.source==='experiment'&&this.ctx.points.length;
      for(const value of ['simulation','both'])$('rcResidualKind').querySelector('[value='+value+']').disabled=!simAvailable;
      if(!simAvailable)$('rcResidualKind').value='fit';
      else if(this.residualSource!==s.source)$('rcResidualKind').value='both';
      this.residualSource=s.source;
      this.draw();for(const id of ['rcExportSummary','rcExportPoints','rcExportSVG','rcContinue'])$(id).disabled=false;$('rcContinue').textContent=s.source==='experiment'?'Bilancio e relazione →':'Relazione →';
    }
    simulationAt(x){return A.interpolate(this.ctx.points,x-this.state.deltaTime)+this.state.deltaVoltage;}
    draw(){
      if(!this.fit)return;const f=this.fit,s=this.state,log=$('rcLogPlot').checked,sign=Math.sign(f.a),transform=v=>{const q=(v-f.finalValue)*sign;return !log?v:q>0?Math.log(q):NaN;},map=new Map();
      for(let i=0;i<=220;i++){const x=f.from+(f.to-f.from)*i/220;map.set(x,{x});}for(const p of f.residuals)map.set(p.x,{...p});
      const data=[...map.values()].sort((a,b)=>a.x-b.x).map(p=>{const fit=f.predict(p.x),sim=this.simulationAt(p.x),sigma=p.sigma??(s.source==='experiment'?s.commonSigma:null);return{...p,originalY:p.y,y:transform(s.source==='simulation'?A.interpolate(this.points(),p.x):p.y),fit:transform(fit),sim:transform(sim),sigma:log?(s.finalMode==='fixed'&&finitePositive(sigma)?sigma/Math.abs(p.y-f.finalValue):undefined):sigma};});
      const series=[{key:'y',label:s.source==='simulation'?'Campioni simulati':'Dati originali',color:'#64748b',role:'data',points:s.source==='experiment',line:s.source!=='experiment',sigmaKey:'sigma'},{key:'fit',label:'Fit esponenziale',color:'#4264ef'}];
      if(s.source==='experiment'&&s.overlay&&this.ctx.points.length)series.push({key:'sim',label:'Simulazione',color:'#149783',dash:'5 4'});
      $('rcLogNotice').hidden=!log;$('rcLogNotice').textContent='Vista di ln(|V − V∞| / 1 V). '+(f.residuals.some(p=>!Number.isFinite(transform(p.y)))?'Alcuni punti attraversano V∞ e non sono rappresentabili qui; rimangono inclusi nel fit. ':'')+(s.finalMode==='fit'?'V∞ stimato: barre d’errore logaritmiche non riportate.':'Barre logaritmiche da u(V)/|V − V∞|, approssimazione del primo ordine.');$('rcCurveTitle').textContent=log?'ln(|V − V∞| / 1 V)':'Tensione e fit';$('rcLegend').innerHTML=series.map(t=>`<span><i style="background:${t.color}"></i>${t.label}</span>`).join('');
      this.plot.set({data,series,logX:false,xUnit:'s',xLabel:'Tempo',yUnit:log?'':'V',yLabel:log?'ln(|V − V∞| / 1 V)':'Tensione di uscita',plainY:log,noZero:log,guides:[]});
      const mode=$('rcResidualKind').value;
      const references=[...(mode!=='simulation'?[{key:'residual',label:'Misura − fit',color:'#345ac8',role:'fit'}]:[]),
        ...(mode!=='fit'?[{key:'simResidual',label:'Misura − simulazione',color:'#b34c13',role:'model'}]:[])];
      const residuals=f.residuals.map(p=>({...p,simResidual:p.y-this.simulationAt(p.x),
        sigma:p.sigma??(s.source==='experiment'?s.commonSigma:undefined)}));
      const config=window.LabPlot.residualConfig(residuals,references,{xUnit:'s',xLabel:'Tempo',yUnit:'V'});
      this.resPlot.set(config);
      $('rcResidualNote').textContent=config.note+(mode!=='fit'&&residuals.every(p=>!Number.isFinite(p.simResidual))?
        ' Controlla Δt e la durata della simulazione.':mode==='both'?' Blu: misura − fit. Arancione: misura − simulazione.':'');
    }
    download(text,mime,name){const link=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:mime}));link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);$('rcSaveNote').textContent='Download richiesto: '+name+'. La destinazione dipende dal browser.';}
    exportSummary(){if(this.dirty||!this.fit)return;const s=this.state,f=this.fit,rows=[['grandezza','valore_SI','u_standard_SI','unita','metodo_o_ipotesi'],...this.resultRows.map(([l,v,u,n],i)=>[l,v,u,i===3?'Hz':'s',n]),['V_infinito',f.finalValue,f.uFinal,'V',s.finalMode],['ampiezza_A',f.a,f.uA,'V','V = V_infinito + A exp(-(t-t0)/tau)'],['inizio_fit',f.from,null,'s','Primo campione incluso'],['fine_fit',f.to,null,'s','Ultimo campione incluso'],['RMS_residui',f.rms,null,'V','sqrt(media(residuo^2))'],['R2_descrittivo',f.r2,null,'1','Non è un test di bontà del modello'],['chi2_ridotto',f.reducedChi2,null,'1','Solo con u(V) fornite; tempi esatti'],['origine_dati',null,null,'',s.source==='simulation'?'Simulazione':s.dataset.name],['R_riferimento',s.reference.R,s.reference.uR,'ohm',s.reference.kind],['C_riferimento',s.reference.C,s.reference.uC,'F',s.reference.kind],['rho_R_C',s.reference.rho??null,null,'1','Correlazione esplicita di R e C'],['indipendenza_R_C_fit',null,null,'',s.reference.independent?'Assunta':'Non assunta'],['metodo_fit',null,null,'',s.method],['numero_punti_fit',f.count,null,'1','Campioni originali nell’intervallo'],['t0',f.t0,null,'s','Origine temporale del modello'],['uV_comune',s.source==='experiment'?s.commonSigma:null,null,'V','Se disponibile; la colonna uV dei dati ha precedenza'],['ipotesi_fit',null,null,'','Tempi esatti; errori di tensione indipendenti; u dei parametri da linearizzazione locale; V_infinito noto trattato come esatto'],['riferimento_circuito',null,null,'',s.stamp],['nota_circuito',null,null,'',this.ctx.notice],['traslazione_simulazione_t',s.deltaTime,null,'s','I dati originali non sono modificati'],['traslazione_simulazione_V',s.deltaVoltage,null,'V','I dati originali non sono modificati'],...f.warnings.map(w=>['nota',null,null,'',w])];this.download(A.csv(rows),'text/csv;charset=utf-8','rc-misure.csv');}
    exportPoints(){if(this.dirty||!this.fit)return;const s=this.state,f=this.fit,rows=[['tempo_s','V_dati_V','uV_V','V_fit_V','residuo_fit_V','V_simulazione_V','residuo_simulazione_V','log_abs_V_meno_Vinf_su_1V'],...f.residuals.map(p=>{const sim=this.simulationAt(p.x);return[p.x,p.y,p.sigma??(s.source==='experiment'?s.commonSigma:null),p.fit,p.residual,sim,p.y-sim,Math.log(Math.abs(p.y-f.finalValue))];})];this.download(A.csv(rows),'text/csv;charset=utf-8','rc-dati-residui.csv');}
    graphExport(){
      if(this.dirty||!this.fit)return null;
      const f=this.fit,origin=this.state.source==='simulation'?'Simulazione':this.state.dataset.name;
      const label=origin+' · '+F(f.from,'s')+' → '+F(f.to,'s');
      const p=window.PlotExport.parameter;
      return {title:this.state.logPlot?'Tensione RC in scala logaritmica':'Transitorio RC',name:'rc-curva-fit',
        plots:[{svg:this.plot.svg,plot:this.plot,series:this.plot.series,label},
          {svg:this.resPlot.svg,plot:this.resPlot,series:this.resPlot.series,label:'Residui',note:this.resPlot.config.note,residual:true}],
        parameters:[p('tau','τ dal fit',f.tau,'s',f.uTau),p('amplitude','A dal fit',f.a,'V',f.uA),
          p('final',this.state.finalMode==='fit'?'V∞ dal fit':'V∞ fissata',f.finalValue,'V',f.uFinal),
          p('chi2','χ² del fit',Number.isFinite(f.reducedChi2)?f.reducedChi2*f.df:null),p('reduced-chi2','χ²/ν del fit',f.reducedChi2),p('df','ν del fit',f.df)]};
    }
    exportSVG(){
      const spec=this.graphExport();
      if(spec)window.PlotExport.downloadSVG(spec,this.dialog,this.download.bind(this));
    }
    bind(){
      document.addEventListener('click',e=>{if(e.target.closest('[data-open-rc]')){if(window.acWorkbench?.dialog.open)window.acWorkbench.dialog.close();this.open();}});$('rcReturnSettings').addEventListener('click',()=>document.querySelector('.rc-controls').scrollIntoView({block:'start'}));$('rcClose').addEventListener('click',()=>this.dialog.close());$('rcCompute').addEventListener('click',()=>this.calculate());
      this.dialog.addEventListener('close',()=>{this.fileTicket=(this.fileTicket||0)+1;clearTimeout(this.previewTimer);this.cancelPending();});
      this.dialog.addEventListener('click',e=>{const b=e.target.closest('[data-rc-source]');if(b){this.state.source=b.dataset.rcSource;this.sourceControls(true);this.markDirty();}});
      this.dialog.addEventListener('change',e=>{if(e.target.closest('.rc-fit-window'))return;const id=e.target.id;if(['rcLogPlot','rcResidualKind'].includes(id)){if(id==='rcLogPlot'){const next={...this.state,logPlot:e.target.checked};if(!this.dirty){try{this.commit(next);}catch(error){this.error(error.message);return;}}else this.state=next;}if(!this.dirty)this.draw();return;}if(id==='rcTimeUnit'){try{const previous=A.UNITS[this.state.timeUnit];this.state.from=this.value('rcFrom')*previous;this.state.to=this.value('rcTo')*previous;this.state.timeUnit=e.target.value;this.sourceControls(false);}catch(err){this.error(err.message);}}if(id==='rcSegment'){this.state.segment=Number(e.target.value);this.sourceControls(true);}if(['rcMethod','rcFinalMode'].includes(id))this.finalControls();if(['rcDelimiter','rcDecimal','rcHeader'].includes(id))this.preview();if(!e.target.closest('.rc-import'))this.markDirty();});
      this.dialog.addEventListener('input',e=>{if(e.target.closest('.rc-fit-window'))return;if(['rcFrom','rcTo'].includes(e.target.id))this.range.draw();if(e.target.id==='rcRaw'){this.fileTicket=(this.fileTicket||0)+1;clearTimeout(this.previewTimer);this.previewTimer=setTimeout(()=>this.preview(),200);}else if(!['rcLogPlot','rcResidualKind'].includes(e.target.id)&&!e.target.closest('.rc-import'))this.markDirty();});
      $('rcUseData').addEventListener('click',()=>this.useData());$('rcDemo').addEventListener('click',()=>this.useData(true));$('rcChooseCSV').addEventListener('click',()=>$('rcCSVFile').click());
      $('rcCSVFile').addEventListener('change',async()=>{const file=$('rcCSVFile').files[0],ticket=this.fileTicket=(this.fileTicket||0)+1;if(!file)return;try{if(file.size>200000)throw new Error('Scegli un CSV di massimo 200 kB.');const text=await file.text();if(ticket!==this.fileTicket||!this.dialog.open)return;this.setRaw(text);$('rcDatasetName').value=file.name.slice(0,120);this.preview();}catch(e){if(ticket===this.fileTicket)this.error(e.message);}finally{if(ticket===this.fileTicket)$('rcCSVFile').value='';}});
      $('rcExportSummary').addEventListener('click',()=>this.exportSummary());$('rcExportPoints').addEventListener('click',()=>this.exportPoints());$('rcExportSVG').addEventListener('click',()=>this.exportSVG());
      $('rcContinue').addEventListener('click',()=>{if(this.dirty||!this.fit||$('rcError').hidden===false)return;window.labWorkbench.open({kind:'rc',tab:this.state.source==='experiment'?'data':'report',rcContext:this.ctx,fromRC:true});});
    }
  }
  const finitePositive=v=>Number.isFinite(v)&&v>0;
  window.RCStudyContext={adapter,context,prepare};
  window.rcWorkbench=new RCWorkbench();
})();
