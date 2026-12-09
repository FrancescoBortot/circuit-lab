(() => {
  'use strict';
  const A=window.OpampAnalysis,F=window.LocalProjects,M=window.FreeModel,L=window.LabModel,$=id=>document.getElementById(id),copy=x=>JSON.parse(JSON.stringify(x)),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=(v,u='')=>v===null||v===undefined?'—':L.format(v,u,5);
  class OpampWorkbench{
    constructor(){
      this.tasks=new window.CircuitTasks();this.revision=0;
      const dialog=this.dialog=document.createElement('dialog');dialog.id='opampDialog';dialog.className='opamp-workbench';dialog.setAttribute('aria-labelledby','opTitle');
      dialog.innerHTML=`
        <header class="op-header">
          <div><h2 id="opTitle">Analisi delle misure sugli operazionali</h2>
          <p>Usa questo strumento per ricavare banda, fase o CMRR da letture al banco, oppure studiare come l’uscita cambia con l’ampiezza. Per una semplice sovrapposizione al grafico del circuito, usa <strong>Confronta misure raccolte in laboratorio</strong>.</p></div>
          <button class="icon-button" id="opClose" aria-label="Chiudi analisi delle misure sugli operazionali">×</button>
        </header>
        <div class="op-body">
          <section class="op-input">
            <h3>1. Scegli che cosa vuoi misurare</h3>
            <div class="op-tasks" role="group" aria-label="Tipo di misura">
              <button type="button" class="button" data-op-task="vtc" aria-pressed="true">Ampiezza · VTC</button>
              <button type="button" class="button" data-op-task="bandwidth" aria-pressed="false">Banda e fase</button>
              <button type="button" class="button" data-op-task="cmrr" aria-pressed="false">Modo comune · CMRR</button>
            </div>
            <p id="opTaskHelp" class="op-task-help"></p>
            <h3>2. Incolla o importa le letture</h3>
            <label class="op-raw-label" for="opRaw">Dati CSV</label>
            <textarea id="opRaw" rows="7" spellcheck="false"></textarea>
            <div class="op-import-actions">
              <label class="button">Apri CSV<input type="file" id="opFile" accept=".csv,.txt,text/csv,text/plain" hidden></label>
              <button type="button" class="button" id="opDemo">Carica un esempio</button>
            </div>
            <details class="details-settings">
              <summary>Formato CSV e unità</summary>
              <p class="field-hint">Mantieni le otto intestazioni del modello. Usa Hz, V picco-picco e gradi. Le colonne opzionali di fase e incertezza standard possono restare vuote.</p>
              <p class="field-hint">Per il CMRR, usa <code>differential</code> (Vin = V₂−V₁) e <code>common</code> (Vin è la tensione uguale su ciascun ingresso). In alternativa, usa <code>v1</code> e <code>v2</code> alla stessa frequenza e indica la fase per entrambe.</p>
              <div class="form-grid">
                <label class="field">Separatore<select id="opDelimiter" class="form-select"><option value=";">Punto e virgola</option><option value=",">Virgola</option><option value="tab">Tabulazione</option></select></label>
                <label class="field">Decimale<select id="opDecimal" class="form-select"><option value=".">Punto</option><option value=",">Virgola</option></select></label>
              </div>
            </details>
            <div id="opG0Field" class="field" hidden>
              <label for="opG0">Guadagno di riferimento G₀ · V/V</label>
              <div class="input-unit"><input id="opG0" type="number" step="any"></div>
              <p class="field-hint">Compila G₀ per stimare il taglio a G₀/√2. Se lasci il campo vuoto, puoi comunque vedere il guadagno e la fase.</p>
            </div>
              <label class="field" id="opReferenceField">Ingresso usato per VTC e banda<select id="opReference" class="form-select"><option value="v1">V₁ · V₂ a massa</option><option value="v2">V₂ · V₁ a massa</option><option value="differential">Differenziale · V₂ − V₁</option><option value="common">Comune · V₁ = V₂</option></select></label>
            <details class="details-settings">
              <summary>Nome della misura</summary>
              <label class="field">Nome nel progetto<input class="form-select" id="opName" maxlength="120"></label>
            </details>
            <h3>3. Calcola i risultati</h3>
            <button type="button" class="button primary" id="opAnalyze">Analizza le misure</button>
            <button type="button" class="button" id="opCancel" hidden>Annulla calcolo</button>
            <p id="opStatus" role="status"></p><p id="opError" class="op-error" role="alert" hidden></p>
          </section>
          <section class="op-results" aria-label="Risultati delle misure">
            <div id="opEmpty" class="op-empty">Qui compariranno i risultati dopo l’analisi. Per provare il flusso, carica l’esempio e premi <strong>Analizza le misure</strong>.</div>
            <div id="opResult" hidden>
              <div class="op-result-top"><strong id="opSummary"></strong><div><button class="button" id="opCSV">Dati CSV</button><button class="button" id="opSummaryCSV">Riepilogo CSV</button><button class="button" id="opSVG">Grafico SVG</button></div></div>
              <div id="opGraphs">
                <div class="op-graph-settings">
                  <label class="field">Modello per il confronto<select id="opModelReference" class="form-select"><option value="bias">Al punto di lavoro DC</option><option value="linear">Riferimento lineare</option></select></label>
                  <label class="field" id="opQuantityField">Grandezza<select id="opQuantity" class="form-select"><option value="db">Modulo · dB</option><option value="phase">Fase · gradi</option></select></label>
                  <label class="field">Frequenza della curva VTC · Hz<select id="opFrequency" class="form-select"></select></label>
                </div>
                <p id="opBiasWarning" class="op-error" role="status" hidden></p>
                <div class="op-plot-area"><svg id="opPlot" tabindex="0" role="img" aria-label="Grafico delle misure dell’operazionale"></svg></div>
                <p id="opPlotNote" class="field-hint"></p>
                <section id="opResidualSection" hidden><h3>Residui del modello</h3><div class="op-plot-area"><svg id="opResidualPlot" tabindex="0" role="img" aria-label="Residui del confronto"></svg></div><p id="opResidualNote" class="field-hint"></p></section>
              </div>
              <section id="opCommonMode">
                <h3>Guadagni differenziale e comune</h3>
                <div class="op-table-wrap"><table><thead><tr><th>f · Hz</th><th>|Aᴅ| · V/V</th><th>|Aᴄ| · V/V</th><th>CMRR · dB</th><th>u(CMRR) · dB</th><th>Metodo</th></tr></thead><tbody id="opCMRR"></tbody></table></div>
              </section>
              <details class="details-settings">
                <summary>Misure, rapporti e ipotesi</summary>
                <div class="op-table-wrap"><table><thead><tr><th>Modo</th><th>f · Hz</th><th>Vin · Vpp</th><th>Vout · Vpp</th><th>|G| · V/V</th><th>u(G) · V/V</th><th>Fase · °</th><th id="opModelHeading">Al punto di lavoro · V/V</th><th>Scarto G · V/V</th></tr></thead><tbody id="opRows"></tbody></table></div>
                <p id="opAssumptions" class="field-hint"></p><ul id="opWarnings" class="op-warnings"></ul>
              </details>
            </div>
          </section>
        </div>`;
      document.body.append(dialog);this.plot=new window.LabPlot($('opPlot'),()=>{});this.residualPlot=new window.LabPlot($('opResidualPlot'),()=>{});
      $('opClose').addEventListener('click',()=>this.dialog.close());dialog.addEventListener('close',()=>{this.revision++;this.tasks.cancel();});dialog.addEventListener('cancel',()=>this.tasks.cancel());
      for(const button of dialog.querySelectorAll('[data-op-task]'))button.addEventListener('click',()=>{
        this.setTask(button.dataset.opTask);
        if(this.result)try{
          if(this.task!=='cmrr')this.commit({...this.state,plot:this.task});
          this.render();
        }catch(error){this.error(error.message);}
      });
      $('opAnalyze').addEventListener('click',()=>this.analyze());$('opCancel').addEventListener('click',()=>this.tasks.cancel());
      $('opDemo').addEventListener('click',()=>{$('opRaw').value=A.demo();$('opName').value='Esempio sintetico · operazionali';$('opDelimiter').value=';';$('opDecimal').value='.';$('opG0').value='4.7';this.dirty();});
      $('opFile').addEventListener('change',async()=>{const file=$('opFile').files[0];if(!file)return;try{if(file.size>200000)throw Error('Il file supera 200 kB.');$('opRaw').value=await file.text();this.dirty();}catch(e){this.error(e.message);}$('opFile').value='';});
      for(const id of ['opRaw','opName','opG0','opDelimiter','opDecimal','opReference'])$(id).addEventListener('input',()=>{this.dirty();$('opAnalyze').disabled=Boolean($('opReference').selectedOptions[0]?.disabled);});
      for(const id of ['opFrequency','opQuantity','opModelReference'])$(id).addEventListener('change',()=>{if(this.result){try{this.commit({...this.state,plot:this.task==='cmrr'?this.state.plot:this.task,plotFrequency:Number($('opFrequency').value)||null,quantity:$('opQuantity').value,modelReference:$('opModelReference').value});this.render();}catch(e){this.error(e.message);}}});
      $('opCSV').addEventListener('click',()=>this.download(A.csv(this.result,$('opModelReference').value),'text/csv;charset=utf-8','operazionali-dati.csv'));
      $('opSummaryCSV').addEventListener('click',()=>this.download(window.RCAnalysis.csv([['grandezza','frequenza_Hz','valore','incertezza_standard','unita','metodo'],['G0',null,this.state.g0,null,'V/V',this.state.g0===null?'Riferimento non inserito':'Riferimento dichiarato'],...(this.result.cutoff?[['taglio',null,this.result.cutoff.frequency,null,'Hz','Primo attraversamento discendente di G0/√2']]:[]),...this.result.cmrr.map(r=>['CMRR',r.frequency,r.value,r.uValue,'dB',r.method]),['ipotesi',null,null,null,'',this.result.assumptions]]),'text/csv;charset=utf-8','operazionali-riepilogo.csv'));
      $('opSVG').addEventListener('click',()=>{
        const spec=this.graphExport();
        if(spec)window.PlotExport.downloadSVG(spec,this.dialog,this.download.bind(this));
      });
      document.addEventListener('click',e=>{if(e.target.closest('[data-open-opamp]'))this.open();});
    }
    graphExport(){
      if(!this.result||this.task==='cmrr'||!this.plot.data.length)return null;
        const kind=this.task;
        const label=(kind==='vtc'?'VTC · '+fmt(Number($('opFrequency').value),'Hz'):'Bode · '+($('opQuantity').value==='phase'?'Fase':'Modulo'))
          +' · '+$('opReference').selectedOptions[0].textContent;
        const plots=[{svg:this.plot.svg,plot:this.plot,series:this.plot.series,label,note:this.result.biasWarnings?.join(' ')}];
        if(!$('opResidualSection').hidden)plots.push({svg:this.residualPlot.svg,plot:this.residualPlot,series:this.residualPlot.series,label:'Residui',note:this.residualPlot.config.note,residual:true});
        const p=window.PlotExport.parameter;
        return {plots,title:this.state.name,name:'operazionali-grafico',
          parameters:kind==='bandwidth'?[p('cutoff','f꜀ interpolata',this.result.cutoff?.frequency,'Hz'),
            p('g0','G₀ dichiarato',this.state.g0,'V/V')]:[]};
    }
    setTask(task){
      this.task=task;
      const hints={
        vtc:'Mantieni fissa la frequenza e varia l’ampiezza di ingresso. Inserisci una riga vtc con ingresso e uscita in Vpp per ogni ampiezza.',
        bandwidth:'Mantieni fissa l’ampiezza in ingresso e varia la frequenza. Inserisci una riga bandwidth per ogni frequenza. La fase è facoltativa.',
        cmrr:'Misura il guadagno con ingresso differenziale e con ingresso comune alla stessa frequenza e allo stesso punto di lavoro. Il CMRR in dB è 20 log₁₀(|Aᴅ/Aᴄ|).'
      };
      for(const button of this.dialog.querySelectorAll('[data-op-task]'))button.setAttribute('aria-pressed',String(button.dataset.opTask===task));
      $('opTaskHelp').textContent=hints[task];
      $('opG0Field').hidden=task!=='bandwidth';
      $('opReferenceField').hidden=task==='cmrr'||!this.dual;
    }
    error(message){$('opError').hidden=!message;$('opError').textContent=message||'';}
    dirty(){this.revision++;this.tasks.cancel();$('opAnalyze').disabled=Boolean($('opReference').selectedOptions[0]?.disabled);$('opCancel').hidden=true;this.result=null;$('opResult').hidden=true;$('opEmpty').hidden=false;$('opStatus').textContent='Modifiche da analizzare. I dati salvati restano disponibili nel JSON.';this.error('');}
    open(options={}){try{const editor=window.circuitEditor;this.owner=editor.active?{snapshot:()=>editor.snapshot(),save:s=>{editor.doc.opampStudy=copy(s);editor.persist();}}:{snapshot:()=>window.GuidedLab.snapshot(),save:s=>window.GuidedLab.setOpampStudy(s)};const text=this.owner.snapshot();if(!text)return;const raw=F.readJSON(text),doc=raw.mode==='free'?M.parse(text):L.circuit(L.parse(text));this.contextDoc=doc;this.stamp=window.StudyContext.signature(doc);this.state=copy(raw.opampStudy||{version:1,name:'Misure operazionale',raw:A.headers.join(';')+'\n',delimiter:';',decimal:'.',g0:null,plot:'vtc',plotFrequency:null,points:[],stamp:''});
      if(['vtc','bandwidth'].includes(options.plot))this.state.plot=options.plot;
      for(const [id,value]of [['opName',this.state.name],['opRaw',this.state.raw],['opG0',this.state.g0??''],['opDelimiter',this.state.delimiter==='\t'?'tab':this.state.delimiter],['opDecimal',this.state.decimal],['opReference',this.state.reference||'v1'],['opQuantity',this.state.quantity||'db'],['opModelReference',this.state.modelReference||'bias']])$(id).value=value;
      const observed=this.state.points.map(point=>point.mode);
      const initial=observed.length&&!observed.includes(this.state.plot)?
        observed.includes('vtc')?'vtc':observed.includes('bandwidth')?'bandwidth':'cmrr':this.state.plot;
      const dual=this.dual=doc.components.some(c=>c.type==='V'&&c.id==='V2');for(const option of $('opReference').options){option.disabled=!dual&&option.value!=='v1';option.hidden=option.disabled;}if(!dual)$('opReference').value='v1';this.setTask(initial);
      this.result=null;$('opResult').hidden=true;$('opEmpty').hidden=false;$('opAnalyze').disabled=Boolean($('opReference').selectedOptions[0]?.disabled);$('opCancel').hidden=true;$('opStatus').textContent=this.state.stamp&&this.state.stamp!==this.stamp?'Circuito modificato rispetto all’analisi salvata: controlla la corrispondenza delle misure.':'';this.error('');(window.StudentDock?.open(this.dialog)||this.dialog.showModal());
      if(this.state.points.length)this.showSaved();
    }catch(e){window.circuitEditor.note(e.message,true);}}
    async showSaved(){const revision=++this.revision;$('opAnalyze').disabled=true;$('opCancel').hidden=false;try{const result=await this.tasks.run('opampData',{study:this.state,doc:this.contextDoc});if(revision===this.revision){this.result=result;this.render();}}catch(e){if(e.name!=='AbortError'&&revision===this.revision)this.error(e.message);}finally{if(revision===this.revision){$('opAnalyze').disabled=Boolean($('opReference').selectedOptions[0]?.disabled);$('opCancel').hidden=true;}}}
    commit(candidate){F.checkStudyUpdate(this.owner.snapshot(),'opampStudy',candidate);this.owner.save(candidate);this.state=copy(candidate);}
    async analyze(){
      const revision=++this.revision;
      try{
        const delimiter=$('opDelimiter').value==='tab'?'\t':$('opDelimiter').value,decimal=$('opDecimal').value;
        const raw=$('opRaw').value,points=A.parse(raw,{delimiter,decimal});
        const g0=$('opG0').value.trim();
        const candidate={...this.state,name:$('opName').value,raw,delimiter,decimal,
          g0:g0===''?null:Number(g0),
          plot:this.task==='cmrr'?this.state.plot:this.task,
          quantity:$('opQuantity').value,modelReference:$('opModelReference').value,
          reference:$('opReference').value,points,stamp:this.stamp};
        A.validateStudy(candidate);
        $('opAnalyze').disabled=true;$('opCancel').hidden=false;this.error('');
        const result=await this.tasks.run('opampData',{study:candidate,doc:this.contextDoc});
        if(revision!==this.revision)return;
        this.commit(candidate);this.result=result;this.render();
        $('opStatus').textContent='Misure e analisi salvate nel progetto. Scarica il JSON per conservarle su file.';
      }catch(e){if(revision===this.revision)this.error(e.name==='AbortError'?'Analisi annullata.':e.message);}
      finally{if(revision===this.revision){$('opAnalyze').disabled=Boolean($('opReference').selectedOptions[0]?.disabled);$('opCancel').hidden=true;}}
    }
    modelLabel(){return $('opModelReference').value==='linear'?'Riferimento lineare':'Al punto di lavoro DC';}
    render(){const r=this.result,model=$('opModelReference').value;
      $('opGraphs').hidden=this.task==='cmrr';$('opCommonMode').hidden=this.task!=='cmrr';$('opSVG').hidden=this.task==='cmrr';
      $('opModelHeading').textContent=this.modelLabel()+' · V/V';$('opEmpty').hidden=true;$('opResult').hidden=false;$('opSummary').textContent=r.rows.length+(r.rows.length===1?' misura':' misure')+(this.task==='bandwidth'&&r.cutoff?' · taglio '+fmt(r.cutoff.frequency,'Hz'):'');$('opRows').innerHTML=r.rows.map(p=>'<tr>'+[p.mode,fmt(p.frequency),fmt(p.input),fmt(p.output),fmt(p.gain),fmt(p.uGain),fmt(p.phase),fmt(A.prediction(p,model).gain),fmt(A.prediction(p,model).residual)].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('');$('opCMRR').innerHTML=r.cmrr.length?r.cmrr.map(p=>'<tr>'+[fmt(p.frequency),fmt(p.ad),fmt(p.ac),fmt(p.value),fmt(p.uValue),p.method].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="6">Servono coppie AD/AC o A1/A2 alla stessa frequenza.</td></tr>';$('opWarnings').innerHTML=r.warnings.map(w=>'<li>'+esc(w)+'</li>').join('');$('opAssumptions').textContent=r.assumptions+' '+(r.comparisonNotice||'');if(this.task!=='cmrr')this.draw();}
    draw(){
      const kind=this.task,phase=$('opQuantity').value==='phase',model=$('opModelReference').value;
      const frequencies=[...new Set(this.result.rows.filter(p=>p.mode==='vtc').map(p=>p.frequency))].sort((a,b)=>a-b);
      const current=Number($('opFrequency').value)||this.state.plotFrequency||frequencies[0];
      $('opFrequency').innerHTML=frequencies.map(f=>'<option value="'+f+'"'+(f===current?' selected':'')+'>'+fmt(f)+'</option>').join('');
      $('opFrequency').parentElement.hidden=kind!=='vtc'||!frequencies.length;
      const rows=this.result.rows.filter(p=>p.mode===kind&&(kind!=='vtc'||p.frequency===Number($('opFrequency').value))).map(p=>{
        const h=A.prediction(p,model);
        return {x:kind==='vtc'?p.input:p.frequency,
          out:kind==='vtc'?p.output:phase?p.phase:p.db,
          model:kind==='vtc'?h.output:phase?h.phase:h.gain>0?20*Math.log10(h.gain):null,
          sigma:kind==='vtc'?p.uOutput:phase?p.uPhase:p.uGain!==null&&p.gain>0?window.ACAnalysis.K*p.uGain/p.gain:null};
      }).filter(p=>Number.isFinite(p.out)||Number.isFinite(p.model)).sort((a,b)=>a.x-b.x);
      $('opQuantityField').hidden=kind==='vtc';
      this.plot.controls.hidden=!rows.length;$('opPlot').parentElement.hidden=!rows.length;$('opSVG').disabled=!rows.length;
      const axes={logX:kind==='bandwidth',xUnit:kind==='vtc'?'Vpp':'Hz',xLabel:kind==='vtc'?'Ampiezza di ingresso':'Frequenza',
        yUnit:kind==='vtc'?'Vpp':phase?'°':'dB'};
      if(!rows.length)this.plot.clear();
      else this.plot.set({...axes,data:rows,series:[
        {key:'out',label:'Misure',color:'#345ac8',points:true,line:false,sigmaKey:'sigma'},
        {key:'model',label:this.modelLabel(),color:'#b34c13',dash:'5 4'}
      ],noZero:kind==='bandwidth',yLabel:kind==='vtc'?'Ampiezza di uscita':phase?'Fase di uscita − ingresso':'Modulo del guadagno'});
      const residuals=rows.map(row=>({...row,scarto:Number.isFinite(row.out)&&Number.isFinite(row.model)?
        (phase&&kind==='bandwidth'?window.ACAnalysis.wrap(row.out-row.model):row.out-row.model):null}));
      $('opResidualSection').hidden=!residuals.some(row=>Number.isFinite(row.scarto));
      if(!$('opResidualSection').hidden){
        const config=window.LabPlot.residualConfig(residuals,[{key:'scarto',label:'Misura − modello',color:'#b34c13',role:'model'}],axes);
        this.residualPlot.set(config);$('opResidualNote').textContent=config.note;
      }else this.residualPlot.clear();
      $('opBiasWarning').textContent=this.result.biasWarnings?.join(' ')||'';
      $('opBiasWarning').hidden=kind!=='bandwidth'||!$('opBiasWarning').textContent;
      const cutoffNote=kind==='bandwidth'&&this.result.rows.some(row=>row.mode==='bandwidth')&&this.state.g0===null?' Inserisci G₀ e rianalizza per stimare il taglio.':'';
      $('opPlotNote').textContent=rows.length?'Punti blu per le misure, tratteggio per il modello.'+
        (kind==='vtc'?' Il modello usa il guadagno a piccolo segnale. La saturazione si può osservare nelle misure.':'')+cutoffNote+
        (kind==='bandwidth'&&model==='bias'&&this.result.biasWarnings?.length?' Il guadagno nullo è riportato in V/V nella tabella.':''):
        kind==='vtc'?'Aggiungi righe vtc con ingresso e uscita in Vpp.':'Servono righe bandwidth per questa vista. Per vedere la fase, compila anche phase_deg.';
    }
    download(text,mime,name){window.circuitEditor.download(text,mime,name);}
  }
  window.opampWorkbench=new OpampWorkbench();
})();
