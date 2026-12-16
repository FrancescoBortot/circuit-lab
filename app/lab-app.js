(() => {
  'use strict';let studentCalculationError='',projectEpoch=0;
  const M=window.LabModel,$=id=>document.getElementById(id),$$=q=>[...document.querySelectorAll(q)];
  const STORAGE='circuit-lab-v2',format=M.format,copy=M.clone,esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const store=window.LocalProjects.createStore({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},STORAGE,M.parse);
  let storageState={ok:false},calculating=false,calculationReady=false,calculationRevision=0;const tasks=new window.CircuitTasks();
  const unitSets={smallCurrent:[[1e-12,'pA'],[1e-9,'nA'],[1e-6,'µA'],[1e-3,'mA']],conductanceFactor:[[1e-6,'µA/V²'],[1e-3,'mA/V²'],[1,'A/V²']],slew:[[1,'V/s'],[1e6,'V/µs']],current:[[1e-6,'µA'],[1e-3,'mA'],[1,'A']],res:[[1,'Ω'],[1e3,'kΩ'],[1e6,'MΩ']],cap:[[1e-12,'pF'],[1e-9,'nF'],[1e-6,'µF'],[1e-3,'mF'],[1,'F']],time:[[1e-9,'ns'],[1e-6,'µs'],[1e-3,'ms'],[1,'s']],freq:[[1,'Hz'],[1e3,'kHz'],[1e6,'MHz']],voltage:[[.001,'mVpp'],[1,'Vpp']]};
  let project={name:'Il mio laboratorio',experiment:'rc',analysis:'time',circuits:{rc:M.defaults('rc')},layouts:{}};
  let lastSimulationResult=null,diagramFitPending=false;let derivedMetrics=[];let panel='components',selected=null,quantity='voltage',data=[],valid=true,debounce,timer;
  const units={},visible={vin:true,vin2:true,out:true,source:false,linear:true,current:true,db:true,phase:true};
  const S=M.semiconductor,networkDiagram=M.usesNetwork,secondInput=p=>p.type==='difference'||S.twoInputs(p), chargeAnalysis=p=>M.isRadiation(p)&&M.radiation.hasPre(p);
  const current=()=>M.CATALOG.find(c=>c.id===project.experiment),params=()=>project.circuits[current().type];
  const get=(object,path)=>path.split('.').reduce((v,k)=>v[k],object);
  const set=(object,path,value)=>{const keys=path.split('.'),last=keys.pop();keys.reduce((v,k)=>v[k],object)[last]=value;};
  function toast(text,error=false){clearTimeout(timer);$('toast').textContent=text;$('toast').classList.toggle('error',error);$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,error?6500:3000);}
  function updateSaveStatus(){if(!window.circuitEditor?.active){$('saveStatus').textContent=storageState.ok?'Recupero automatico attivo':'Sessione locale · esporta una copia';$('saveStatus').dataset.state=storageState.ok?'saved':'unsaved';}}
  function ensureSession(){if(!project.session)project.session={id:crypto.randomUUID?crypto.randomUUID():'session-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10),createdAt:new Date().toISOString()};}
  function trialLabel(){
    const trial=window.GuidedTrials.current(project,M.CATALOG),type=params().type;
    const menu=$('sheetPresetMenu'),diode=$('diodePresetGroup');
    if(menu.dataset.circuit!==type){
      menu.dataset.circuit=type;menu.open=false;
      const isDiode=type==='diode-iv';
      diode.hidden=!isDiode;menu.hidden=isDiode;
      if(isDiode){
        $('diodePresetList').innerHTML=S.DIODE_RANGES.map(({key,label,current})=>
          '<button type="button" data-sheet-preset="'+key+'"><strong>'+label+'</strong><span>'+current+'</span></button>').join('');
      }else{
        $('sheetPresetList').innerHTML=presets[type].map(([key,label])=>
          '<button type="button" data-sheet-preset="'+key+'">'+esc(label)+'</button>').join('');
      }
    }
    const label=$('sheetPresetLabel'),resistance=$('diodeActiveResistance');
    const selectedLabel=trial.label||'Scegli una prova';
    const trialText=selectedLabel+(trial.modified?' · personalizzata':'');
    if($('activeTrial').textContent!==trialText)$('activeTrial').textContent=trialText;
    if(label.textContent!==selectedLabel)label.textContent=selectedLabel;
    if(type==='diode-iv'){
      const actual='R₁ in uso · '+format(params().R1,'Ω',5);
      if(resistance.textContent!==actual)resistance.textContent=actual;
    }
    $('guidedTrialChanged').hidden=!trial.modified;
    for(const button of document.querySelectorAll('.sheet-preset [data-sheet-preset]')){
      if(button.dataset.sheetPreset===trial.preset)button.setAttribute('aria-current','true');
      else button.removeAttribute('aria-current');
    }
    const advice=$('sheetPresetAdvice'),hint=type==='diode-iv'?'':S.presetHint(type,trial.preset||(S.extra.is(type)?presets[type][0][0]:''));
    advice.textContent=hint;advice.hidden=!hint;
  }
  function guidedCSV(){
    if(project.analysis==='mosOutput'&&family){
      const extra=familySeries();
      return window.RCAnalysis.csv([['VDS_V','ID_riferimento_A',...extra.map(t=>t.label+' · A')],
        ...familyRows().map(row=>[row.x,row.out,...extra.map(t=>row[t.key]??'')])]);
    }
    if(project.analysis==='bode'&&Object.hasOwn(data[0]||{},'preDb')){
      return window.RCAnalysis.csv([['frequenza_Hz','OUT_dB','OUT_fase_gradi','PRE_dB','PRE_fase_gradi','SHAPER_dB','SHAPER_fase_gradi'],
        ...data.map(row=>[row.x,row.db,row.phase,row.preDb,row.prePhase,row.shaperDb,row.shaperPhase].map(x=>Number.isFinite(x)?x:''))]);
    }
    return M.csv(params(),project.analysis,data);
  }
  function sessionState(withResult=false){
    if(window.circuitEditor?.active)return;const detail={text:M.serialize(project)};
    if(withResult&&calculationReady){
      const ns='http://www.w3.org/2000/svg',phase=plot.phasePlot?.parentPlot===plot?plot.phasePlot.svg:null;
      let svg=$('plot').cloneNode(true);
      if(phase){
        const stacked=document.createElementNS(ns,'svg'),second=phase.cloneNode(true);
        const [, ,width,height]=svg.getAttribute('viewBox').split(' ').map(Number);
        const [, ,phaseWidth,phaseHeight]=phase.getAttribute('viewBox').split(' ').map(Number);
        svg.setAttribute('width',width);svg.setAttribute('height',height);
        second.setAttribute('width',phaseWidth);second.setAttribute('height',phaseHeight);second.setAttribute('y',height);
        stacked.setAttribute('viewBox','0 0 '+Math.max(width,phaseWidth)+' '+(height+phaseHeight));stacked.append(svg,second);svg=stacked;
      }
      svg.setAttribute('xmlns',ns);const style=document.createElementNS(ns,'style');style.textContent='text{font:10px Arial;fill:#65768c}';svg.prepend(style);
      detail.result={analysis:project.analysis,quantity,csv:guidedCSV(),svg:svg.outerHTML,count:plot.data.length,...(lastSimulationResult?.values?.truth?{truthCsv:S.truthCsv(params(),lastSimulationResult.values.truth,project.extraStudy?.records[params().type])}:{}),points:params().type==='rc'&&project.analysis==='time'?data.map(p=>({x:p.x,y:p.out})):null};}
    return detail;
  }
  function emitState(withResult=false){const detail=sessionState(withResult);if(detail)document.dispatchEvent(new CustomEvent('guided-lab-state',{detail}));}
  function persist(checkpoint=false){ensureSession();storageState=store.write(M.serialize(project),checkpoint);trialLabel();updateSaveStatus();emitState();}
  function activate(id){
    if(!applyFields())return;
    const next=M.selectExperience(project,id);if(!next)return;stopPlayback();project=next;quantity='voltage';selected=null;
    renderNavigation();renderInspector();fitDiagram();calculate();persist();return true;
  }
  function renderNavigation(){
    const groups=[...new Set(M.CATALOG.map(c=>c.group||c.day))];
    const titles=['','Prima','Seconda','Terza','Quarta','Quinta','Sesta'];
    $('circuitList').innerHTML='<button class="library-editor" data-open-editor><span>＋</span><strong>Editor libero<small>Costruisci da zero</small></strong></button>'+
      groups.map(group=>{
        const heading=group==='extra'?'Esperienze extra':group==='extra-lessons'?'Extra-lezioni':titles[group]+' giornata';
        const buttons=M.CATALOG.filter(c=>(c.group||c.day)===group).map(c=>
          `<button class="circuit-option" data-experiment="${c.id}" aria-pressed="${project.experiment===c.id}"><span class="catalog-circuit-name"><strong>${c.name}</strong>${c.step?'<small>Esperienza '+c.step+'</small>':''}</span><span class="catalog-circuit-mark" aria-hidden="true">${project.experiment===c.id?'✓':'›'}</span></button>`
        ).join('');
        return `<section class="library-group" data-catalog-group="${group}" aria-labelledby="library-group-${group}"><h2 id="library-group-${group}">${heading}</h2>${buttons}</section>`;
      }).join('');
    const c=current();
    $('guidedRCAnalysis').hidden=c.type!=='rc';
    $('circuitTitle').textContent=c.name;
    $('openHalfAdderLesson').hidden=c.type!=='half-adder';
    $('commonSourceDesign').hidden=c.type!=='common-source';
    const p=params(),options=M.analyses(p),tabs=S.is(p)?options:[['time','Transitorio'],['bode','Bode'],chargeAnalysis(p)?['charge','Linearità · Q']:['vtc','VTC']];
    $$('[data-analysis]').forEach((button,index)=>{
      const [key,label]=tabs[index]||['',''];button.dataset.analysis=key;
      button.hidden=!key;button.textContent=label;
      button.disabled=!options.some(([option])=>option===key);
      button.setAttribute('aria-pressed',String(key===project.analysis));
    });
    $('guidedBenchMode').closest('.bench-mode-strip').hidden=S.isCharacteristic(project.analysis);

  }
  function field(path,label,unit='',hint='',disabled=false,override){
    const value=override??get(params(),path)??M.physical(params())[path]??(path==='sweepPoints'?41:0),options=unitSets[unit];let factor=1;
    if(options){if(units[path]&&options.some(o=>o[0]===units[path]))factor=units[path];else{factor=options[0][0];for(const[f]of options)if(Math.abs(value)>=f)factor=f;units[path]=factor;}}
    const id='param-'+path.replaceAll('.','-'),chosen=selected===path||(selected==='Rg'&&path==='rg');
    return `<div class="field ${chosen?'selected':''}" data-key="${path}"><label for="${id}">${label}</label><div class="input-unit"><input id="${id}" data-field="${path}" type="text" inputmode="decimal" value="${window.StudentTools.displayQuantity(value/factor)}" ${override!==undefined?'data-relative-pulse':''} ${disabled?'disabled':''} aria-describedby="error-${id}">${options?`<select data-unit="${path}" data-previous="${factor}" aria-label="Unità: ${label}" ${disabled?'disabled':''}>${options.map(([f,l])=>`<option value="${f}" ${f===factor?'selected':''}>${l}</option>`).join('')}</select>`:`<span>${unit}</span>`}</div>${hint?`<p class="field-hint">${hint}</p>`:''}<p class="field-error" id="error-${id}"></p></div>`;
  }
  const select=(path,label,options,hint='')=>`<div class="field" data-key="${path}"><label for="select-${path}">${label}</label><select class="form-select" id="select-${path}" data-select="${path}">${options.map(([v,l])=>`<option value="${v}" ${get(params(),path)===v?'selected':''}>${l}</option>`).join('')}</select>${hint?`<p class="field-hint">${hint}</p>`:''}<p class="field-error"></p></div>`;
  function sourceFields(channel,label){
    const p=params(),w=p['wave'+channel],periodic=['sine','square','triangle'].includes(w.kind),k='wave'+channel;
    const waves=[...(M.isRadiation(p)?[['pulse','Impulso rettangolare']]:[]),['sine','Sinusoidale'],['square','Quadra'],['triangle','Triangolare'],['dc','Continua'],['ground','A massa']];
    if(p.type==='mos-iv')return '<section class="signal-card"><h3>Generatore di gate</h3>'+field('wave1.level','Tensione a monte di R₁','V')+'</section>';
    if(p.type==='diode-iv')return '<p class="field-hint">La sorgente continua viene regolata dalla scansione I–V.</p>';
    if(p.type==='rc'&&channel===1)waves.unshift(['cycle','Carica e scarica'],['charge','Carica'],['discharge','Scarica']);
    return `<section class="signal-card"><h3><span class="channel-dot ${channel===2?'teal':''}"></span>${label}</h3>${select(k+'.kind','Forma del segnale',waves)}${w.kind==='pulse'?(p.type==='preamp'?field(k+'.level','V_in · impulso rispetto all’offset','V','Inserisci un valore negativo per l’impulso della scheda.',false,w.level-w.low)+field(k+'.low','Offset · livello di riposo','V','Il livello durante l’impulso è offset + V_in.'):field(k+'.level','Livello durante l’impulso','V')+field(k+'.low','Livello di riposo','V'))+field(k+'.width','Durata dell’impulso T','time')+field(k+'.delay','Ritardo iniziale','time')+field(k+'.period','Periodo di ripetizione','time')+field(k+'.rise','Tempo del fronte iniziale','time')+field(k+'.fall','Tempo del fronte finale','time'):periodic?field(k+'.vpp','Ampiezza picco-picco','voltage')+field(k+'.frequency','Frequenza','freq')+`<div class="form-grid">${field(k+'.offset','Offset','V')}${field(k+'.phase','Fase','°')}</div>`+(w.kind==='square'?field(k+'.duty','Duty cycle','%'):''):!['discharge','ground'].includes(w.kind)?field(k+'.level','Tensione della sorgente','V'):''}${p.type==='rc'?field('initial','Tensione iniziale su C','V',''):''}</section>`;
  }
  const presets=window.GuidedTrials.PRESETS;
  function advancedFields(html){
    const p=params();if(S.isCharacteristic(project.analysis))return '';const mode=p.baselineMode||'auto',open=$('inspectorContent').querySelector('[data-baseline-settings]')?.open;
    let inputs='';
    for(const i of p.type==='difference'&&p.drive==='independent'||S.twoInputs(p)?[1,2]:[1]){
      const k='wave'+i,w=p[k],periodic=['sine','square','triangle'].includes(w.kind),path=w.kind==='discharge'?'initial':k+(periodic?'.vpp':'.level');
      if(html.includes(`data-field="${path}"`))continue;
      inputs+=field(path,(i===2?'V₂':'V_in')+(periodic?' · ampiezza picco-picco':w.kind==='pulse'?' · impulso rispetto al riposo':w.kind==='discharge'?' · tensione iniziale su C':' · livello della sorgente'),periodic?'voltage':'V',w.kind==='ground'?'Ingresso a massa: scegli un’altra forma in Segnali per applicare una tensione.':w.kind==='pulse'?'Il livello durante l’impulso è livello di riposo + V_in.':'Valore condiviso con il pannello Segnali.',w.kind==='ground',w.kind==='pulse'?w.level-w.low:undefined);
    }
    return `<details class="details-settings" data-baseline-settings${open?' open':''}><summary>Avanzate · Ingresso e baseline</summary>${inputs}${select('baselineMode','Baseline di riferimento',[['auto','Automatica'],['manual','Valore manuale'],['interval','Media su un intervallo']],'Riferimento per le misure di uscita nel transitorio e in carica. Non modifica la tensione del generatore né i campioni simulati.')}${mode==='manual'?field('baselineValue','Baseline manuale di OUT','V'):mode==='interval'?field('baselineStart','Inizio intervallo baseline','time')+field('baselineEnd','Fine intervallo baseline','time','Media pesata sul tempo. L’intervallo deve essere contenuto nel transitorio. Nella scansione in carica è usato in ogni impulso simulato.'):'<p class="field-hint">Impulsi: ultimo campione prima del fronte. Segnali periodici e continui: punto di lavoro DC, quando disponibile.</p>'}</details>`;
  }
  const opampFields=p=>`<section class="form-section">${select('opamp','Operazionale',[['limited','Banda e saturazione'],['physical','Fisico semplificato'],['ideal','Ideale']])}<details class="details-settings" ${['U1','U2'].includes(selected)?'open':''}><summary>Alimentazione, guadagno e banda</summary>${p.opamp==='physical'?field('positive','Alimentazione V+','V')+field('negative','Alimentazione V−','V')+field('slew','Slew rate interno','slew')+field('rout','Resistenza di uscita','res')+field('ilimit','Corrente massima erogata/assorbita','current'):field('rail','Alimentazione simmetrica ±','V')}${field('headroom','Margine rispetto alle alimentazioni','V')}${field('a0','Guadagno ad anello aperto A₀','V/V')}${field('gbw','Prodotto guadagno-banda','freq','Modello generico a polo dominante. I limiti aggiuntivi si attivano con Fisico semplificato.')}</details></section>`;
  function groupInspector(content,hardware){
    const group=(title,kind)=>{
      const section=document.createElement('section'),heading=document.createElement('h3');
      section.className='inspector-card';section.dataset.inspectorGroup=kind;heading.textContent=title;section.append(heading);return section;
    };
    const inputs=group(panel==='components'?'Valori dei componenti':panel==='signals'?'Parametri dei segnali':'Parametri dell’analisi',panel);
    const general=group('Modello e montaggio','general');
    const help=[];
    for(const node of [...content.children]){
      if(node===hardware)continue;
      if(node.matches('.rc-launch,.component-help,.guided-analysis-reading'))help.push(node);
      else if(panel==='components'&&(node.matches('.form-section,.field-checkbox,[data-baseline-settings]')||/^(mosVto|mosKp|mosLambda|pVto|pKp|pLambda|diodeIs|diodeN|wave2\.level)$/.test(node.dataset.key)))general.append(node);
      else inputs.append(node);
    }
    content.append(inputs);
    if(panel==='components'){
      general.append(hardware);content.append(general);
    }else content.append(hardware);
    content.append(...help);
  }
  function renderInspector(focus){
    const content=$('inspectorContent'),panelChanged=content.dataset.panel!==panel,helpOpen=Boolean(content.querySelector('[data-rc-help]')?.open),precisionOpen=Boolean(content.querySelector('[data-analysis-precision]')?.open),readingOpen=Boolean(content.querySelector('[data-analysis-reading]')?.open),p=params();$$('[data-panel]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.panel===panel)));
    if(arguments.length||!selected){content.dataset.selectedField=focus||'';content.dataset.selectedPanel=panel;}
    $('inspectorTitle').textContent=panel==='components'?(selected?'Proprietà · '+selected:'Componenti del circuito'):panel==='signals'?'Segnali in ingresso':'Impostazioni dell’analisi';
    let html='';
    if(panel==='components'){
      if(S.is(p)){
        const checkbox=(key,label)=>`<label class="field-checkbox">${label}<input data-check="${key}" type="checkbox" ${p[key]?'checked':''}></label>`;
        html+=S.fields(p).map(([key,label,unit])=>field(key,label,unit,key==='RL'&&p.type==='mos-amplifier'?
          'Il valore nominale di 10 MΩ rappresenta la lettura ideale. In modalità reale viene sostituito dalla sonda configurata. Un valore diverso resta come carico esterno.':S.componentHint(p.type,key))).join('');
        if(p.type==='half-wave-rc')html+=checkbox('externalLoad','Inserisci il carico esterno Rᴸ')+field('initial','Tensione iniziale su C₁','V');
        if(p.type==='mos-iv')html+=checkbox('gateMeter','Collega il voltmetro da 10 MΩ al gate');
        for(const [key,label] of S.extra.switches(p.type))html+=checkbox(key,label);
        if(p.type==='precision-rectifier')html+=opampFields(p);
        if(S.extra.isLogic(p.type)||p.type==='half-adder')html+='<p class="field-hint">Il CD4007UB ha body comuni ai pin 7 e 14. Nel modello i body seguono il source locale, senza effetto body.</p>';
        if(p.type==='nmos-nand')html+='<p class="field-hint">M3 è rappresentato con corpo al source locale e senza effetto body. Rleak (100 MΩ) fissa il potenziale del nodo intermedio a canali spenti.</p>';
      }else{
      html+=M.isRadiation(p)?M.radiation.fields(p).map(([key,label,unit])=>field(key,label,unit)).join(''):p.type==='rc'?field('R','Resistenza R','res')+field('C','Condensatore C','cap'):field('R1','Resistenza d’ingresso R₁','res')+field('Rf','Resistenza di feedback Rf','res');
      if(M.isRadiation(p)){
        const checkbox=(key,label)=>`<label class="field-checkbox">${label}<input data-check="${key}" type="checkbox" ${p[key]?'checked':''}></label>`;
        if(['pz-shaper','detector-chain'].includes(p.type))html+=checkbox('pzEnabled','Inserisci la compensazione Rpz');
        if(p.type==='shaper-buffer')html+=checkbox('outputBuffer','Buffer aggiuntivo in uscita');
        if(M.radiation.hasFinal(p))html+=checkbox('biasEnabled','Bias DC nello stadio finale')+(p.biasEnabled?field('wave2.level','Riferimento DC del bias','V'): '');
      }
      if(p.type==='derivative')html+=field('C1','Condensatore in serie C₁','cap');
      if(p.type==='difference')html+=field('R3','Resistenza d’ingresso R₃','res')+field('R4','Resistenza verso massa R₄','res')+'<button class="text-button" id="balanceResistors">Bilancia: R₃ = R₁ e R₄ = Rf <svg><use href="#i-arrow"/></svg></button>';
      if(p.type==='rc'&&!M.real(p))html+=`<section class="form-section">${select('instrument','Generatore e oscilloscopio',[['ideal','Circuito ideale'],['generator','Solo generatore'],['direct','Oscilloscopio · senza sonde'],['probe','Oscilloscopio · sonde 10×'],['custom','Valori personalizzati']])}${p.instrument==='ideal'?'<p class="field-hint">Scegli una configurazione per aggiungere le impedenze degli strumenti allo schema.</p>':`<details class="details-settings" ${['Rg','CH1','CH2'].includes(selected)?'open':''}><summary>Modifica le impedenze degli strumenti</summary>${field('rg','R del generatore','res')}${p.instrument==='generator'?'':field('scopeR','R d’ingresso di ogni canale','res')+field('scopeC','C d’ingresso di ogni canale','cap','Include cavi e sonde.')}</details>`}</section>`;
      else if(p.type!=='rc')html+=opampFields(p);
      }
    }else if(panel==='signals'){
      if(p.type==='difference')html+=select('drive','Come sono pilotati gli ingressi',[['independent','Due segnali indipendenti'],['v1','V₁ attivo · V₂ a massa'],['v2','V₂ attivo · V₁ a massa'],['common','Modo comune · V₁ = V₂'],['differential','Differenziale · V₂ = −V₁']]);
      const namedInputs=S.extra.isLogic(p.type)||p.type==='half-adder';
      const label=p.type==='difference'?(p.drive==='v2'?'Ingresso V₂':p.drive==='common'?'Segnale comune V₁ = V₂':p.drive==='differential'?'Differenza V₂ − V₁':'Ingresso V₁'):namedInputs?'Ingresso A':'Ingresso V₁';
      html+=sourceFields(1,label);if(p.type==='difference'&&p.drive==='independent'||S.twoInputs(p))html+=sourceFields(2,namedInputs?'Ingresso B':'Ingresso V₂');
      if(M.real(p)&&!S.isCharacteristic(project.analysis))html+='<p class="field-hint">Ampiezze delle sorgenti ideali, prima di R_G. IN/OUT sono le letture dei canali collegati; V₂ è il nodo fisico d’ingresso.</p>';else if(p.type!=='rc'&&!S.is(p))html+='<p class="field-hint">Ampiezze impostate nel punto V₁/V₂ della scheda, non a vuoto sul generatore.</p>';
    }else{
      const descriptions={time:p.type==='rc'?'Segui la carica e la scarica del condensatore e misura quanto tempo impiega l’uscita a cambiare.':p.type==='derivative'?'Confronta la forma dell’ingresso con l’uscita per verificare la derivazione del segnale.':'Confronta ingressi e uscita nel tempo: osserva guadagno, inversione e possibili limiti di uscita.',bode:'Scopri come cambiano guadagno e sfasamento al variare della frequenza. Utile per studiare filtri e banda passante.',charge:'Varia la durata di impulsi negativi, calcola Qin = |Vin|·T/Rin e confronta i massimi rispetto alla baseline con un fit lineare.',vtc:'Aumenta l’ampiezza di una sinusoide a frequenza fissa e osserva dove l’uscita smette di crescere linearmente.'};
      descriptions.xy='Confronta V_in e V_out allo stesso istante. Modifica il segnale nel pannello Segnali.';
      html=`<section class="guided-analysis-choice"><label for="guidedAnalysis">Che cosa vuoi studiare?</label><select class="form-select" id="guidedAnalysis" aria-describedby="guidedAnalysisPurpose">${M.analyses(p).map(([value,label])=>`<option value="${value}" ${project.analysis===value?'selected':''}>${label}</option>`).join('')}</select><p id="guidedAnalysisPurpose">${descriptions[project.analysis]||S.characteristic(project.analysis)?.status||''}</p></section>`;
      if(p.type==='difference'&&project.analysis!=='time')html+=select('bodeInput','Quale ingresso confrontare con OUT',[['differential','Differenza V₂ − V₁'],['v1','V₁ · V₂ a massa'],['v2','V₂ · V₁ a massa'],['common','Modo comune V₁ = V₂']],'Questa scelta vale per Bode e VTC. I segnali del Transitorio si impostano in Segnali.');
      let reading='';
      if(S.isCharacteristic(project.analysis)){
        html+=field('dcPoints','Punti della scansione','punti','Da 8 a 201.');
        if(p.type==='mos-iv')html+=field('wave1.level','Tensione a monte di R₁','V')+field('drainBias','Polarizzazione Vᴅₛ','V');
        reading=project.analysis==='diodeIV'
          ?'Corrente in ampere su scala logaritmica. Fit non pesato di ln(Iᴅ) contro Vᴅ, da 1 µA a 10 mA se raggiungibili con la sorgente fino a 20 V. Il CSV include la corrente prevista dal fit e il residuo in ampere.'
          :'L’asse verticale mostra Iᴅ in ampere. La stima usa due punti attorno al punto di lavoro in saturazione. La scansione di gate si ferma al primo limite fra 4,5 V di generatore e 4 mA di drain.';
      }
      if(project.analysis==='time'){
        html+=`<div class="guided-analysis-settings"><h3>Intervallo del grafico</h3><label class="field-checkbox" for="autoTime">Durata automatica<input id="autoTime" data-check="autoTime" type="checkbox" ${p.autoTime?'checked':''}></label><p class="field-hint">Disattiva per scegliere il tempo da visualizzare.</p>${field('duration','Tempo visualizzato','time','',p.autoTime)}${p.type==='rc'&&p.wave1.kind==='cycle'?field('switchTime','Inizio della scarica','time','',p.autoTime):''}</div><details class="details-settings" data-analysis-precision${precisionOpen?' open':''}><summary>Risoluzione del grafico</summary>${field('samples','Punti minimi','punti','Da 400 a 10 000. Il calcolo aggiunge fronti e vertici e aumenta la risoluzione quando serve. Maggiori valori possono richiedere più tempo.')}</details>`;
        reading='L’asse orizzontale mostra il tempo.'+(p.type==='rc'?' Dal menu sopra il grafico scegli Tensioni oppure Corrente in R; l’asse verticale mostra la grandezza scelta.':' L’asse verticale mostra le tensioni di ingresso e uscita.')+' Attiva Due cursori per leggere valori e differenze tra due istanti.';
      }
      if(project.analysis==='bode'){
        html+=`<div class="guided-analysis-settings"><h3>Segnale e intervallo delle frequenze</h3>${field('wave1.vpp','Vpp in ingresso','voltage','Ampiezza conservata nel segnale. Il Bode mostra Vout/Vin: nel modello lineare il guadagno è indipendente da Vpp.')}${['pulse','dc','sine','square','triangle'].includes(p.wave1.kind)?field(p.wave1.kind==='pulse'?'wave1.low':p.wave1.kind==='dc'?'wave1.level':'wave1.offset','Offset DC · punto di lavoro','V'):''}${field('fmin','Frequenza minima','freq')}${field('fmax','Frequenza massima','freq')}</div><p class="field-hint">Risposta a piccolo segnale, attorno al punto di lavoro: la curva descrive il comportamento lineare del modello.</p>`;
        reading='L’asse orizzontale è la frequenza in Hz, su scala logaritmica. Nel menu sopra il grafico scegli Modulo (dB) o Fase (°). 0 dB corrisponde a un rapporto di ampiezza pari a 1; 20 dB a 10.'+(p.type==='rc'?' Il rapporto è Vout/V₁, dopo la resistenza del generatore.':p.type==='difference'?' Il rapporto è riferito all’ingresso scelto qui sopra.':' Il rapporto è Vout/V₁.')+' La curva usa 601 frequenze.'+(p.type==='rc'?' Per vedere carica e scarica scegli Tempo · Transitorio.':' La saturazione si osserva nel Transitorio o nella VTC.');
      }
      if(project.analysis==='charge'){
        html+=`<div class="guided-analysis-settings"><h3>Scansione della durata T</h3>${field('chargeMin','Durata minima','time')}${field('chargeMax','Durata massima','time')}${field('chargePoints','Impulsi da provare','punti','Da 3 a 25. Ogni punto usa un impulso negativo isolato e fronti istantanei. Ampiezza V_in e offset del segnale corrente sono conservati (per un segnale periodico si usa Vpp/2 come escursione dell’impulso negativo); Qin è la carica aggiuntiva rispetto al riposo, assumendo massa virtuale. Con offset diverso da zero si attendono almeno 20 τpre prima dell’impulso.')}</div>`;
        reading='Asse orizzontale: carica iniettata nominale in coulomb. Asse verticale: picco di uscita rispetto alla baseline. La linea tratteggiata è il fit lineare dei punti simulati. I residui sono inclusi nel CSV; non sono assegnate incertezze sperimentali ai dati simulati.';
      }
      if(project.analysis==='vtc'){
        const rangeHint=p.type==='mos-amplifier'?`Al banco da 0 a 1 Vpp. Solo simulazione oltre 1 Vpp, fino a ${S.amplifierSweepLimit} Vpp.`:'La scansione parte da 0 Vpp.';
        html+=`<div class="guided-analysis-settings"><h3>Sinusoide della prova</h3>${field('sweepMax','Ampiezza massima in ingresso','voltage',rangeHint)}${field('wave1.frequency','Frequenza fissa','freq')}${field('wave1.offset','Offset','V')}</div><details class="details-settings" data-analysis-precision${precisionOpen?' open':''}><summary>Risoluzione e calcolo</summary>${field('sweepPoints','Ampiezze da provare','punti','Da 11 a 101. Per ogni ampiezza si calcola la risposta a regime.')}<p class="field-hint">Il regime è verificato confrontando due periodi; Vpp,OUT è misurata sull’ultimo. Puoi annullare il calcolo dal pulsante sopra il grafico.</p></details>`;
        reading='L’asse orizzontale mostra l’ampiezza in ingresso (Vpp), quello verticale l’ampiezza di uscita (Vpp). La linea tratteggiata è la previsione lineare. '+(S.is(p)?'Osserva dove il rapporto OUT/IN si discosta dal guadagno a piccolo segnale.':'Per osservare la saturazione scegli un operazionale con limiti in Componenti.');
        if(p.type==='common-source')reading+=' Confronta le curve con e senza bypass C₃ mantenendo la stessa frequenza e lo stesso carico.';
      }
      if(project.analysis==='xy')reading='V_in è sull’asse X e V_out, dopo C₂, sull’asse Y. Il grafico collega i campioni in ordine temporale e, per un segnale periodico, mostra l’ultimo periodo disponibile.';
      html+=`<details class="details-settings guided-analysis-reading" data-analysis-reading${readingOpen?' open':''}><summary>Come leggere il grafico</summary><p>${reading}</p></details>`;
    }
    if(p.type==='rc'&&panel==='components')html+='<details class="details-settings component-help" data-rc-help'+(helpOpen?' open':'')+'><summary>Come R e C cambiano la risposta</summary><p>R limita la corrente; C accumula carica. Nel circuito RC ideale, τ = R·C = <strong>'+format(p.R*p.C,'s',4)+'</strong>. Raddoppiare R oppure C raddoppia il tempo caratteristico.</p><p>Dopo una τ resta il 36,8% della differenza dal valore finale. Generatore, sonde e oscilloscopio possono modificare la risposta: nel pannello Misura τ trovi i riferimenti distinti.</p></details>';
    html+=advancedFields(html);
    const hardware=$('guidedBenchMode').closest('.bench-mode-strip'),summary=$('summary'),preset=$('sheetPreset').closest('.sheet-preset');
    summary.remove();hardware.remove();content.innerHTML=html;content.dataset.panel=panel;groupInspector(content,hardware);
    const editable=[...content.querySelectorAll('[data-field], [data-select]')].find(input=>
      panel===content.dataset.selectedPanel&&content.dataset.selectedField&&(input.dataset.field||input.dataset.select)===content.dataset.selectedField);
    const inputs=content.querySelector('[data-inspector-group="'+panel+'"]');
    if(editable){
      const field=editable.closest('.field'),title=field.querySelector('label');
      $('inspectorTitle').textContent=title.textContent;
      const card=document.createElement('section'),heading=document.createElement('h3');
      card.className='inspector-card inspector-selected-field';heading.textContent='Valore da modificare';
      inputs.before(card,summary);card.append(heading,field);content.after(preset);
    }else{
      content.before(preset);inputs.after(summary);
    }
    showMeasuredValues();trialLabel();$('guidedBenchMode').textContent=M.real(p)?'Reale · strumenti e cavi':p.type==='rc'&&p.instrument!=='ideal'?'Strumenti · modello precedente':'Ideale · impostazioni';$('guidedBenchMode').classList.toggle('is-real',M.real(p));
    if(panelChanged||focus)content.parentElement.scrollTop=0;
    if(focus&&editable){editable.focus({preventScroll:true});editable.select?.();}
  }
  function setInspector(open){
    $('appLayout').classList.toggle('inspector-closed',!open);
    for(const id of ['editButton','activeTrial'])$(id).setAttribute('aria-expanded',String(open));
    requestAnimationFrame(()=>plot.draw());
  }
  function clearSelection(){
    if(!applyFields())return;
    diagram.cancelGesture();realDiagram.cancelGesture();selected=null;$('rotateComponent').disabled=true;
    renderInspector();
    const svg=$(networkDiagram(params())?'realSchematic':'schematic');if(svg.contains(document.activeElement))svg.focus({preventScroll:true});
    drawDiagram();globalThis.StudentSelection?.notify(null);
  }
  function selectComponent(id){
    if(!applyFields())return;
    selected=id;panel=id==='V1'||id==='V2'?'signals':'components';setInspector(true);
    const source=id==='V1'||id==='V2',wave=source&&id==='V2'&&(params().drive==='independent'||S.twoInputs(params()))?'wave2':'wave1';
    const kind=source?params()[wave].kind:null;
    const inactive=params().type==='difference'&&((id==='V1'&&params().drive==='v2')||(id==='V2'&&params().drive==='v1'));
    if(S.is(params())){
      const path=S.fields(params()).find(([, , , , ,part])=>part===id)?.[0];
      renderInspector(source?wave+(['sine','square','triangle'].includes(kind)?'.vpp':'.level'):path);
      drawDiagram();globalThis.StudentSelection?.notify(id);
      $('rotateComponent').disabled=!realDiagram.doc.components.some(part=>part.id===id&&!part.benchRole&&['R','C','L'].includes(part.type));
      return;
    }
    renderInspector((M.isRadiation(params())&&M.radiation.fields(params()).some(([k])=>k===id)||['R','C','R1','Rf','R3','R4','C1'].includes(id))?id:id==='Vbias'?'wave2.level':id.startsWith('U')?'rail':id==='Rg'?'rg':id==='CH1'||id==='CH2'?'scopeR':inactive?'drive':source?(kind==='discharge'?'initial':kind==='ground'?wave+'.kind':wave+(['dc','charge','cycle','pulse'].includes(kind)?'.level':'.vpp')):undefined);
    drawDiagram();globalThis.StudentSelection?.notify(id);
    $('rotateComponent').disabled=!(M.isRadiation(params())?M.radiation.fields(params()).some(([k])=>k===id):['R','C','R1','Rf','R3','R4','C1','Rg'].includes(id));
  }
  function showErrors(errors){
    valid=!Object.keys(errors).length;$('saveProject').disabled=!valid;$('exportCSV').disabled=!valid||calculating||!calculationReady;$('exportSVG').disabled=!valid||calculating||!calculationReady;$('guidedCancel').disabled=!valid;
    $$('#inspectorContent .field').forEach(el=>{const text=errors[el.dataset.key]||'';el.classList.toggle('invalid',Boolean(text));el.querySelector('.field-error').textContent=text;el.querySelector('input')?.setAttribute('aria-invalid',String(Boolean(text)));});
    if(!valid){tasks.cancel();calculationRevision++;calculating=false;calculationReady=false;$('guidedCancel').textContent='Ricalcola';$('timeline').hidden=true;stopPlayback();$('resultNotice').textContent=Object.values(errors)[0]+' Il grafico conserva l’ultimo circuito valido.';$('resultNotice').hidden=false;$('calculationStatus').textContent='Correggi i valori';
      const estimates=$('summary').querySelector('.estimate-warning');
      if(estimates){
        estimates.hidden=false;estimates.textContent='Ultimi valori validi · correggi i campi per aggiornare.';
        estimates.parentElement.classList.add('outdated');
      }
    }
  }

  function captureLinks(id,p){
    return window.MeasurementGuide?.captureLinks(id,p,project.guidedTrials?.[id]?.preset,S.DIODE_RANGES)||[];
  }
  // The model can diverge from an observation. Only acquisition edits write the logbook.
  function measuredParameters(){
    const A=window.LabCaptureModel,values=new Map();
    if(!project.comparisonStudy?.capture)return values;
    for(const {section,row,parameter} of captureLinks(project.experiment,params())){
      if(!parameter)continue;
      const state=project.comparisonStudy.capture[A.slot(project.experiment,section)];
      const value=A.modelReading(section,state,row);
      if(value!==null&&(!A.correctsCable(section,state,row)||value>0))values.set(parameter,{value,display:A.inUnit(value,state.units[row]),unit:state.units[row],corrected:A.correctsCable(section,state,row)});
    }
    return values;
  }
  function showMeasuredValues(){
    const readings=measuredParameters();
    for(const field of $('inspectorContent').querySelectorAll('.field[data-key]')){
      const key=field.dataset.key,item=readings.get(key);
      let box=field.querySelector('.measured-original');
      if(!item||window.LabCaptureModel.sameReading(item.value,params()[key])){
        box?.remove();field.querySelector('.simulation-caption')?.remove();continue;
      }
      if(!box){
        const caption=document.createElement('span');caption.className='simulation-caption';
        caption.textContent='Valore in simulazione';field.querySelector('label').append(caption);
        box=document.createElement('div');box.className='measured-original';
        const text=document.createElement('span'),button=document.createElement('button');
        button.type='button';button.className='text-button';button.dataset.restoreReading=key;
        button.textContent='↩ Ripristina valore misurato';
        button.setAttribute('aria-label','Ripristina valore misurato · '+field.querySelector('label').firstChild.textContent);
        box.append(text,button);field.append(box);
      }
      const label=Number(item.display.toPrecision(12)).toLocaleString('it-IT',{maximumSignificantDigits:12});
      box.querySelector('span').textContent=(item.corrected?'Misurato al netto dei cavi':'Valore misurato')+' · '+label+' '+item.unit;
    }
  }
  // Capture bindings load after the breadboard modules, later than the initial inspector.
  document.addEventListener('DOMContentLoaded',showMeasuredValues,{once:true});
  $('inspectorContent').addEventListener('click',event=>{
    const key=event.target.closest('[data-restore-reading]')?.dataset.restoreReading;
    if(!key)return;
    const item=measuredParameters().get(key),input=$('inspectorContent').querySelector('[data-field="'+key+'"]');
    if(!item||!input)return;
    const factor=Number(input.parentElement.querySelector('[data-unit]')?.value||1);
    input.value=window.StudentTools.displayQuantity(item.value/factor);
    input.dispatchEvent(new Event('change',{bubbles:true}));input.focus();
  });
  function updateCapture(id,section,state,update={},editedRows=new Set()){
    const A=window.LabCaptureModel,entry=M.CATALOG.find(entry=>entry.id===id);
    const key=A.slot(id,section),study=update.comparisonStudy||project.comparisonStudy||{version:1,records:{}};
    const previous=project.comparisonStudy?.capture?.[key];
    const comparisonStudy={...study,capture:{...study.capture,[key]:state}};
    const context=project.circuits[entry.type]?project:M.selectExperience(project,id);
    const base=context.circuits[entry.type];
    const warnings=[];
    let next=base;
    for(const {section:linked,row,parameter} of captureLinks(id,base)){
      if(!parameter||linked.id!==section.id)continue;
      const value=A.modelReading(section,state,row);
      if(value===null||A.sameReading(value,base[parameter]))continue;
      if(!editedRows.has(row)&&A.sameReading(value,A.modelReading(section,previous,row)))continue;
      try{
        const candidate=M.normalizeTime({...next,[parameter]:value});
        const errors=M.validate(candidate);
        if(Object.keys(errors).length)throw Error(Object.values(errors)[0]);
        if(M.real(candidate))M.network(candidate);
        next=candidate;
      }catch{warnings.push(section.fields[row].label);}
    }

    updateStudies({...update,comparisonStudy,...(next!==base?{circuits:{...project.circuits,[entry.type]:next}}:{})});
    return warnings;
  }
  function applyFields(rebuild=false,changed=null){
    clearTimeout(debounce);let candidate=copy(params());
    $$('#inspectorContent [data-field]').forEach(input=>{const unit=input.parentElement.querySelector('[data-unit]'),factor=unit?Number(unit.value):1,old=get(candidate,input.dataset.field);if(!input.hasAttribute('data-relative-pulse')&&Number.isFinite(old)&&input.value.trim()===window.StudentTools.displayQuantity(old/factor))return;set(candidate,input.dataset.field,globalThis.StudentTools?globalThis.StudentTools.readQuantity(input):input.value.trim()===''?NaN:Number(input.value)*(unit?Number(unit.value):1));});
    $$('#inspectorContent [data-relative-pulse]').forEach(input=>{const k=input.dataset.field.split('.')[0];candidate[k].level+=candidate[k].low;});
    $$('#inspectorContent [data-select]').forEach(s=>{if(s.dataset.select==='baselineMode'&&s.value==='auto'&&candidate.baselineMode===undefined)return;set(candidate,s.dataset.select,s.value);});
    if(changed==='baselineMode'){
      candidate.baselineValue??=0;candidate.baselineStart??=0;candidate.baselineEnd??=candidate.wave1.kind==='pulse'&&candidate.wave1.delay>0?candidate.wave1.delay/2:candidate.duration/10;
    }
    $$('#inspectorContent [data-check]').forEach(c=>set(candidate,c.dataset.check,c.checked));
    if(changed==='instrument'){
      if(candidate.instrument==='direct'){candidate.rg=50;candidate.scopeR=1e6;candidate.scopeC=120e-12;}
      if(candidate.instrument==='probe'){candidate.rg=50;candidate.scopeR=10e6;candidate.scopeC=12e-12;}
    }
    if(changed==='wave1.kind'&&candidate.type==='rc'){
      if(candidate.wave1.kind==='discharge'&&candidate.initial===0)candidate.initial=candidate.wave1.level;
      if(['charge','cycle'].includes(candidate.wave1.kind)&&params().wave1.kind==='discharge')candidate.initial=0;
    }
    if(M.isRadiation(candidate)||Number.isFinite(candidate.R)&&candidate.R>0&&Number.isFinite(candidate.C)&&candidate.C>0)candidate=M.normalizeTime(candidate);
    showErrors(M.validate(candidate));if(!valid)return false;
    const base=params(),changedParameters=JSON.stringify(base)!==JSON.stringify(candidate);
    project.circuits[current().type]=candidate;
    if(changedParameters||!calculationReady&&!calculating)calculate();if(rebuild)renderInspector();else {syncAutomaticFields();showMeasuredValues();}persist();return true;
  }
  function syncAutomaticFields(){for(const path of ['duration','switchTime']){const input=$('inspectorContent').querySelector(`[data-field="${path}"]`);if(input&&input.disabled){const factor=Number(input.parentElement.querySelector('[data-unit]').value);input.value=window.StudentTools.displayQuantity(get(params(),path)/factor);}}}
  const primaryMetric=r=>r.primary||/CMRR|taglio|banda|costante di tempo|guadagno/i.test(r.label);
  // Keep the source of each result explicit. Never infer numbers from rounded labels.
  const biasName=row=>/^(Vɢₛ|Vᴅₛ|Iᴅ) al punto di lavoro$/.exec(row.label)?.[1];
  const curveCut=row=>row.label.endsWith('−3 dB');
  function leadingMetrics(p,rows,references){
    if(!calculationReady||!valid||!data.length)return [];
    const select=pattern=>references.filter(row=>pattern.test(row.label)).slice(0,1);
    if(project.analysis==='bode'){
      const cuts=rows.filter(row=>curveCut(row)&&row.value!=='Fuori intervallo');
      if(cuts.length)return cuts;
      const band=select(/^(Frequenza di taglio|Taglio della rete|Banda del modello)/);
      if(band.length)return band;
    }
    if(p.type==='rc'&&project.analysis==='time')return select(/^(Costante di tempo|τ nominale)/);
    const bias=rows.filter(biasName);
    if(bias.length)return bias;
    const common=p.type==='difference'&&project.analysis==='bode'&&p.bodeInput==='common';
    const gain=select(common?/^Guadagno di modo comune/:/^Guadagno/);
    if(gain.length&&(!M.isRadiation(p)||p.type==='noninverting'))return gain;
    return rows.filter(row=>row.primary).slice(0,1);
  }
  function measurements(){
    const p=params(),rows=[...derivedMetrics];
    if(M.isRadiation(p)&&project.analysis==='time')rows.push(...M.radiation.timeMetrics(p,data,format,lastSimulationResult?.baselineDC));
    if(project.analysis==='charge'&&data.length)rows.push({label:'Pendenza fit simulato',value:format(data[0].slope*1e-12,'V/pC'),primary:true},{label:'Intercetta fit simulato',value:format(data[0].intercept,'V')});
    if(project.analysis==='time'&&data.length){
      const pp=key=>{let min=Infinity,max=-Infinity;for(const d of data){min=Math.min(min,d[key]);max=Math.max(max,d[key]);}return max-min;};
      rows.push({label:'V₁ picco-picco',value:format(pp('vin'),'V')});
      if(secondInput(p))rows.push({label:'V₂ picco-picco',value:format(pp('vin2'),'V')});
      rows.push({label:'OUT picco-picco',value:format(pp('out'),'V')});
    }
    const summary=$('summary'),referencesOpen=summary.querySelector('details')?.open;
    const references=M.summary(p),lead=leadingMetrics(p,rows,references);
    // Keep the precision of the RC reference consistent with the guide on the plot.
    if(p.type==='rc'&&lead.length&&references.includes(lead[0])){
      const rc=M.rcSummary(p);
      lead[0].value=project.analysis==='time'?format(rc.tau,'s',4):format(rc.cutoff,'Hz',4);
    }
    const metric=(r,label=r.label)=>`<div class="summary-item${primaryMetric(r)?' metric':''}"${r.note?' title="'+esc(r.note)+'"':''}><span>${esc(label)}</span> <strong>${esc(r.value)}</strong></div>`;
    const list=values=>values.filter(r=>!lead.includes(r)).sort((a,b)=>Number(Boolean(primaryMetric(b)))-Number(Boolean(primaryMetric(a)))).map(r=>metric(r)).join('');
    const fromModel=references.includes(lead[0]),bias=lead.length&&biasName(lead[0]);
    const heading=fromModel?'Riferimento del modello':bias?'Punto di lavoro simulato':'Dalla simulazione attuale';
    const title=r=>biasName(r)||({'Costante di tempo':'Costante di tempo τ','Frequenza di taglio Vout/V1':'Taglio Vout/V₁'}[r.label]||r.label);
    const featured=lead.length?`<div class="summary-lead"><div>${heading}</div>${lead.map(r=>metric(r,title(r))).join('')}</div>`:'';
    const other=list(rows),details=list(references);
    const caption=other?(fromModel||bias||!lead.length?'Dalla simulazione attuale':''):(lead.length?'':calculating?'Calcolo in corso.':'Nessuna stima disponibile per l’analisi attuale.');
    summary.innerHTML=`<section class="inspector-card inspector-estimates"><h3>Parametri stimati</h3>
      <p class="field-hint estimate-warning" hidden></p>${featured}${caption?'<p class="field-hint">'+caption+'</p>':''}${other}
      ${rows.some(curveCut)?'<p class="field-hint metric-note">Tagli a −3 dB rispetto al massimo della curva sull’intervallo calcolato.</p>':''}</section>
      ${details?'<details class="inspector-card inspector-references"'+(referencesOpen?' open':'')+'><summary>Riferimenti del modello</summary>'+details+'</details>':''}`;
    const table=$('guidedTruthTable'),truth=lastSimulationResult?.values?.truth;
    table.hidden=!truth;table.innerHTML=truthTable(p,truth);
  }
  const truthDrafts=new Map();
  function truthTable(p,rows){
    if(!rows)return '';
    const voltageInVolts=new Intl.NumberFormat('it-IT',{maximumFractionDigits:3});
    if(p.type==='half-adder'){
      const body=rows.map(({a,b,expectedCarry,expectedSum,carry,out})=>`<tr>
        <td>${a}</td><td>${b}</td><td>${expectedCarry}${expectedSum}</td>
        <td>${voltageInVolts.format(carry)}</td><td>${voltageInVolts.format(out)}</td></tr>`).join('');
      return '<table><caption>Tabella di verità · punto DC</caption><thead><tr>'+
        ['A','B','CS atteso','C sim. (V)','S sim. (V)'].map(label=>'<th scope="col">'+label+'</th>').join('')+
        '</tr></thead><tbody>'+body+'</tbody></table><p class="field-hint">Ingressi di prova a 0 V e Vᴅᴅ. Nel risultato binario, C pesa 2 e S pesa 1.</p>';
    }
    const extra=S.extra.isLogic(p.type),two=S.twoInputs(p);
    const saved=project.extraStudy?.records[p.type],draft=truthDrafts.get(projectEpoch+':'+p.type);
    const acquired=window.LabCaptureModel.truthVoltages(project,project.experiment),measured=acquired?.some(v=>v!==null);
    const head=extra?'<th scope="col">A</th><th scope="col">B</th>':two?'<th scope="col">IN1</th><th scope="col">IN2</th>':'<th scope="col">IN</th>';
    const body=rows.map((row,i)=>{
      const savedVoltage=(acquired||saved?.voltages)?.[i],value=draft?.[i]??(savedVoltage==null?'':String(savedVoltage).replace('.',','));
      return '<tr><th scope="row">'+row.a+'</th>'+(two?'<td>'+row.b+'</td>':'')+
        '<td>'+row.level+'</td><td>'+(extra?voltageInVolts.format(row.out):format(row.out,'V',4))+'</td>'+
        (extra?'<td><input data-truth-voltage type="text" inputmode="decimal" maxlength="24" aria-label="Y misurata in volt con A '+row.a+' e B '+row.b+'" value="'+esc(value)+'"></td>':measured?'<td>'+(savedVoltage==null?'':voltageInVolts.format(savedVoltage))+'</td>':'')+'</tr>';
    }).join('');
    const table='<table><caption>Tabella di verità · punto DC</caption><thead><tr>'+head+(
      extra?'<th scope="col">Y logica</th><th scope="col">Y simulata (V)</th><th scope="col">Y al banco (V)</th>':'<th scope="col">OUT</th><th scope="col">VOUT</th>'+(measured?'<th scope="col">OUT al banco (V)</th>':'')
    )+'</tr></thead><tbody>'+body+'</tbody></table>';
    if(!extra)return table+'<p class="field-hint">Basso sotto 1 V, alto sopra 4 V. Il trattino indica un livello intermedio.</p>';
    return '<form data-truth-measurements>'+table+
      '<p class="field-hint">Livelli simulati: basso sotto il 20% di Vᴅᴅ, alto sopra l’80%. Un campo vuoto indica una misura mancante.</p>'+
      '<button type="submit" class="button">Salva misure di Y</button><p data-truth-status role="status">'+
      (saved?'Misure salvate con Vᴅᴅ = '+format(saved.vdd,'V',4)+'.':'')+'</p></form>';
  }
  $('guidedTruthTable').addEventListener('input',event=>{
    if(event.target.matches('[data-truth-voltage]')){
      truthDrafts.set(projectEpoch+':'+params().type,$$('[data-truth-voltage]').map(el=>el.value));
      $('guidedTruthTable').querySelector('[data-truth-status]').textContent='Misure da salvare.';
    }
  });
  $('guidedTruthTable').addEventListener('submit',event=>{
    if(!event.target.matches('[data-truth-measurements]'))return;
    event.preventDefault();
    const p=params(),form=event.target,fields=[...form.querySelectorAll('[data-truth-voltage]')];
    const status=form.querySelector('[data-truth-status]');
    const voltages=fields.map(input=>input.value.trim()?window.StudentTools.quantity(input.value,1,'V'):null);
    const bad=voltages.findIndex(value=>value!==null&&(!Number.isFinite(value)||Math.abs(value)>1000));
    if(bad>=0){status.textContent='Inserisci una tensione in volt oppure lascia vuoto il campo.';fields[bad].focus();return;}
    const study=copy(project.extraStudy||{version:1,records:{}});
    study.records[p.type]={vdd:p.VDD,voltages};
    const key=project.experiment+':livelli',capture=project.comparisonStudy?.capture?.[key];
    const comparisonStudy=capture?copy(project.comparisonStudy):null;
    if(comparisonStudy){
      comparisonStudy.capture[key].rows=voltages.map((value,i)=>[
        value===null?'':String(value/window.ComparisonData.Y[capture.units[i]]),
        ...(capture.rows[i]?.slice(1)||[])
      ]);
    }
    truthDrafts.delete(projectEpoch+':'+p.type);
    window.GuidedLab.updateStudies({extraStudy:study,...(comparisonStudy?{comparisonStudy}:{})});
    $('guidedTruthTable').querySelector('[data-truth-status]').textContent='Misure salvate con Vᴅᴅ = '+format(p.VDD,'V',4)+'.';
    emitState(true);
  });
  const colors={pre:'#bc7e2e',shaper:'#159e89',vin:'#16804d',vin2:'#9552cc',out:'#e36c16',source:'#b88bce',linear:'#b0bbc9',current:'#4264ef',db:'#4264ef',phase:'#4264ef',a:'#5375cd',b:'#a348a7',v2:'#5375cd',aux:'#a348a7',afterRi:'#5375cd',ch1:'#a58014',ch2:'#00879f',math:'#864b00',gate:'#7555a1',drain:'#3269a5'};
  Object.assign(colors,{carry:'#255ac4',and:'#835421',or:'#007a85',inverted:'#626c80'});
  let guidedMeasureTraces=[],hoveredMeasurementTrace=null;
  const guidedTraceVisibility=new Map();
  const guidedTraceId=key=>params().type+':'+key;
  const familyTasks=new window.CircuitTasks(),familyColors=['#8754b3','#168b71','#ae6144','#5968bc','#127e98','#9a4771'];
  let family=null;
  function familySeries(){
    if(!family)return [];
    return family.curves.map((curve,i)=>({key:'family'+i,label:'Vɢₛ = '+format(curve.gate,'V',5),color:familyColors[i]})).concat(
      family.load?[{key:'loadLine',label:'Retta di carico',color:'#526078',dash:'5 4'}]:[],
      family.point?[{key:'loadPoint',label:'Q · polarizzazione selezionata',color:'#252d3b',points:true,line:false}]:[]);
  }
  function familyRows(){
    const rows=data.map((row,i)=>({...row,...Object.fromEntries(family.curves.map((curve,j)=>['family'+j,curve.current[i]])),
      loadLine:family.load&&row.x<=family.load.voltage?(family.load.voltage-row.x)/family.load.resistance:undefined}));
    if(family.point){
      const {x,current}=family.point,match=rows.find(row=>row.x===x);
      if(match)match.loadPoint=current;
      else{
        const i=rows.findIndex(row=>row.x>x),a=rows[i-1],b=rows[i];
        if(a&&b){
          const row={...a,x,loadPoint:current},fraction=(x-a.x)/(b.x-a.x);
          for(const {key} of familySeries())if(Number.isFinite(a[key])&&Number.isFinite(b[key]))row[key]=a[key]+fraction*(b[key]-a[key]);
          row.out=current;row.loadLine=current;rows.splice(i,0,row);
        }
      }
    }
    return rows;
  }
  function showFamily(){
    $('mosFamilyClear').hidden=!family;
    if(!calculationReady||project.analysis!=='mosOutput')return;
    renderLegend();
    plot.set({...plot.config,data:family?familyRows():data,series:series(),landmarks:landmarks(params(),project.analysis)});
  }
  function clearFamily(status=''){
    familyTasks.cancel();family=null;
    $('mosFamilyRun').disabled=false;
    $('mosFamilyClear').hidden=true;$('mosFamilyStatus').textContent=status;
  }
  $('mosFamilyClear').addEventListener('click',()=>{clearFamily();showFamily();emitState(true);});
  for(const id of ['mosFamilyLevels','mosFamilySupply','mosFamilyResistor'])$(id).addEventListener('input',()=>{
    if(family||familyTasks.job){clearFamily('Valori modificati: ricalcola la famiglia.');showFamily();}
  });
  $('mosFamilyRun').addEventListener('click',async()=>{
    if(!applyFields()||!calculationReady||project.analysis!=='mosOutput')return;
    const generation=calculationRevision,status=$('mosFamilyStatus'),number=text=>text.trim()?Number(text.trim().replace(',','.')):NaN;
    const levels=$('mosFamilyLevels').value.split(/[;\s]+/).filter(Boolean).map(number),supply=$('mosFamilySupply').value.trim(),resistor=$('mosFamilyResistor').value.trim();
    $('mosFamilyRun').disabled=true;status.textContent='Calcolo delle curve…';
    try{
      const result=await familyTasks.run('mosFamily',{params:copy(params()),levels,load:supply||resistor?{voltage:number(supply),resistance:number(resistor)*1000}:null});
      if(generation!==calculationRevision||!valid||project.analysis!=='mosOutput')return;
      family=result;showFamily();emitState(true);
      status.textContent=result.point?'Q: '+format(result.point.x,'V',5)+' · '+format(result.point.current,'A',5):
        result.load?'Q fuori dall’intervallo di Vᴅₛ mostrato.':'Curve calcolate.';
    }catch(error){if(error.name!=='AbortError'&&generation===calculationRevision)status.textContent=error.message;}
    finally{if(generation===calculationRevision&&!familyTasks.job)$('mosFamilyRun').disabled=false;}
  });
  function bodeTraces(phase){
    const stages=data.some(row=>Object.hasOwn(row,'preDb'));
    const output=[{key:phase?'phase':'db',label:stages?'OUT':phase?'Fase':'Guadagno',color:colors.out}];
    if(stages)for(const [id,label] of [['pre','PRE'],['shaper','SHAPER']]){
      output.push({key:id+(phase?'Phase':'Db'),label,color:colors[id]});
    }
    return output;
  }
  function bodePhaseSeries(){
    if(project.analysis!=='bode'||quantity!=='both')return null;
    return bodeTraces(true).map(t=>({...t,dash:'5 4',visible:visible[t.key==='phase'?'db':t.key.replace('Phase','Db')]!==false}));
  }
  $('guidedCompareValues').addEventListener('click',()=>window.parameterWorkbench.open({component:params().type==='half-wave-rc'?'C1':'Rpz'}));
  $('guidedBodeStages').addEventListener('change',()=>{if(applyFields()&&!calculating)calculate();});
  function series(){const p=params();let s;
    if(project.analysis==='bode')s=bodeTraces(quantity==='phase');
    else if(S.isCharacteristic(project.analysis))s=[{key:'out',label:'Corrente Iᴅ',points:project.analysis==='diodeIV'},...(project.analysis==='diodeIV'?[{key:'linear',label:'Fit semilogaritmico',dash:'5 5'}]:[])];
    else if(project.analysis==='charge')s=[{key:'out',label:'Picco rispetto alla baseline',points:true},{key:'linear',label:'Fit lineare',dash:'5 5'}];
    else if(project.analysis==='vtc')s=[{key:'out',label:'Vpp uscita'},{key:'linear',label:S.is(p)?'Piccolo segnale':'Senza saturazione',dash:'5 5'}];
    else if(project.analysis==='xy')s=[{key:'out',label:'V_out'}];
    else if(quantity==='current'&&p.type==='rc')s=[{key:'current',label:'Corrente in R'}];
    else if(guidedMeasureTraces.length)s=guidedMeasureTraces;
    else{s=[{key:'vin',label:M.real(p)?(p.bench.channels?.[0]?.enabled===false?'Ingresso · IN virtuale':'Ingresso · CH1'):'Ingresso · V₁',dash:'5 4'}];if(secondInput(p))s.push({key:'vin2',label:M.real(p)?'Ingresso 2 · V₂ fisico':'Ingresso 2 · V₂',dash:'4 4'});if(M.isRadiation(p)&&M.radiation.hasPre(p)&&p.type!=='preamp')s.push({key:'pre',label:'Uscita preamplificatore',dash:'4 3'});if(p.type==='detector-chain')s.push({key:'shaper',label:'Uscita shaper',dash:'2 3'});s.push({key:'out',label:M.real(p)?(p.bench.channels?.[1]?.enabled===false?'Uscita · OUT virtuale':'Uscita · CH2'):'Uscita · OUT'});if(p.type==='rc'&&(M.real(p)||p.instrument!=='ideal'))s.push({key:'source',label:'Generatore Vɢ',dash:'2 4'});}
    if(project.analysis==='mosOutput')s.push(...familySeries());
    const traces=s.map(d=>({...d,color:d.color||colors[d.key],visible:(d.locations?guidedTraceVisibility.get(guidedTraceId(d.key)):visible[d.key])??d.defaultVisible??true}));
    if(guidedMeasureTraces.length&&!traces.some(trace=>trace.visible))traces.find(trace=>trace.key==='out').visible=true;
    return traces;
  }
  function highlightMeasurement(key){
    const trace=guidedMeasureTraces.find(trace=>trace.key===key),keys=trace?.relatedKeys||[key];
    for(const marker of $('realSchematic').querySelectorAll('[data-measure-traces]')){
      marker.classList.toggle('measurement-highlight',marker.dataset.measureTraces.split(' ').some(key=>keys.includes(key)));
    }
    for(const curve of $('plot').querySelectorAll('[data-measure-curve]')){
      curve.classList.toggle('measurement-highlight',curve.dataset.measureCurve===trace?.key);
    }
  }
  function syncMeasurementHighlight(){
    const legend=$('plotLegend');
    const focused=legend.contains(document.activeElement)?document.activeElement:null;
    highlightMeasurement(hoveredMeasurementTrace||focused?.dataset.trace);
  }
  function renderLegend(){
    const legend=$('plotLegend'),focused=legend.contains(document.activeElement)?document.activeElement.dataset.trace:null;
    legend.innerHTML=series().map(d=>{
      const description=(d.visible?'Nascondi':'Mostra')+' '+d.label+(d.detail?' · '+d.detail:'');
      const label=d.detail?'<strong>'+esc(d.label)+'</strong><small>'+esc(d.detail)+'</small>':esc(d.label);
      return `<button class="legend-button" data-trace="${d.key}" aria-pressed="${d.visible}" title="${esc(description)}" aria-label="${esc(description)}"><svg class="trace-swatch" viewBox="0 0 36 12" aria-hidden="true"><path d="M2 6H34" fill="none" stroke="${d.color}" stroke-width="3" ${d.dash?'stroke-dasharray="'+d.dash+'"':''}/></svg><span>${label}</span></button>`;
    }).join('');
    if(focused)legend.querySelector('[data-trace="'+focused+'"]')?.focus({preventScroll:true});
    const reference=$('guidedTraceReference');
    reference.hidden=!guidedMeasureTraces.length;
    reference.textContent=params().type==='bridge-rectifier'?'Tensioni simulate rispetto a GND. Le differenze indicano l’ordine dei due puntali.':'Tensioni simulate rispetto a GND.';
  }

  function quantityControls(){const p=params(),select=$('plotQuantity');if(project.analysis==='bode')select.innerHTML='<option value="both">Modulo e fase</option><option value="db">Modulo (dB)</option><option value="phase">Fase (°)</option>';else select.innerHTML='<option value="voltage">Tensioni</option><option value="current">Corrente in R</option>';
    if(project.analysis==='bode'&&!['both','db','phase'].includes(quantity))quantity='both';if(project.analysis==='time'&&!['voltage','current'].includes(quantity))quantity='voltage';
    select.value=quantity;select.hidden=S.isCharacteristic(project.analysis)||['vtc','charge','xy'].includes(project.analysis)||(project.analysis==='time'&&p.type!=='rc');
  }
  function plotGuides(p,analysis){
    if(analysis!=='time'||p.type!=='rc')return [];
    const {tau,nominal}=M.rcSummary(p);
    const guides=[{x:tau,label:nominal?'τ nom.':'τ',detail:(nominal?'τ nom.':'τ')+' = '+format(tau,'s',4)}];
    if(p.wave1.kind==='cycle')guides.push({x:p.switchTime,label:'scarica',detail:'Scarica · '+format(p.switchTime,'s',4)});
    return guides;
  }
  function landmarks(p,analysis){
    if(analysis==='mosOutput'||analysis==='mosTransfer'){
      const bias=lastSimulationResult?.values,transfer=analysis==='mosTransfer';
      const x=family?family.point?.x:transfer?bias?.vgs:bias?.vds;
      const y=family?family.point?.current:bias?.id;
      if(!Number.isFinite(x)||!Number.isFinite(y)||x<data[0].x||x>data.at(-1).x)return [];
      const detail='Q · '+format(x,'V',4)+' · '+format(y,'A',4);
      return [{x,y,key:family?'loadPoint':'out',detail,label:'Punto di lavoro '+detail}];
    }
    if(analysis==='bode'&&p.type==='rc'&&!M.real(p)){
      const cutoff=M.rcSummary(p).cutoff;
      if(cutoff<data[0].x||cutoff>data.at(-1).x)return [];
      const value=M.response(p,cutoff),key=quantity==='phase'?'phase':'db';
      return [{x:cutoff,y:value[key],key,label:'Taglio RC · '+format(cutoff,'Hz',4),detail:'Taglio · '+format(cutoff,'Hz',4)}];
    }
    if(analysis!=='time'||!M.isRadiation(p)||p.wave1.kind!=='pulse')return [];
    const metrics=M.radiation.pulseSummary(p,data);
    if(!metrics)return [];
    return [[metrics.maxIndex,'Picco'],[metrics.minIndex,'Minimo']].filter(([i],j,rows)=>i>=0&&(j===0||i!==rows[0][0])).map(([i,label])=>(
      {x:data[i].x,y:data[i].out,key:'out',label:label+' · '+format(data[i].out-metrics.baseline,'V',4)+' dalla baseline',
       detail:label+' ΔV = '+format(data[i].out-metrics.baseline,'V',4)}));
  }
  async function calculate(){
    hoveredMeasurementTrace=null;
    probeTasks.cancel();probeSamples=null;if(guidedProbe.enabled&&!supportsGuidedProbe(params()))guidedProbe.enable(false);
    clearFamily();$('guidedMosFamily').hidden=project.analysis!=='mosOutput';
    $('guidedCompareValues').hidden=project.analysis!=='time'||!(params().type==='half-wave-rc'||['pz-shaper','detector-chain'].includes(params().type)&&params().pzEnabled);
    $('guidedBodeStageControl').hidden=project.analysis!=='bode'||params().type!=='detector-chain';
    const p=copy(params()),revision=++calculationRevision,analysis=project.analysis;studentCalculationError='';stopPlayback();plot.lockHover=false;calculating=true;calculationReady=false;lastSimulationResult=null;derivedMetrics=[];$('guidedCancel').hidden=false;$('guidedCancel').textContent='Annulla calcolo';showErrors({});$('calculationStatus').textContent='Calcolo locale in corso…';data=[];plot.clear();windowStatistics();$('plotLegend').replaceChildren();$('guidedTraceReference').hidden=true;$('readout').replaceChildren();$('resultNotice').hidden=true;$('timeline').hidden=true;quantityControls();drawDiagram(p);measurements();try{
      const result=await tasks.run('guidedResult',{params:p,analysis,stages:!$('guidedBodeStageControl').hidden&&$('guidedBodeStages').checked},fraction=>{if(revision===calculationRevision){const message='Calcolo locale · '+(Math.floor(Math.max(0,Math.min(1,fraction))*20)*5)+'%';if($('calculationStatus').textContent!==message)$('calculationStatus').textContent=message;}});if(revision!==calculationRevision)return;lastSimulationResult=result;data=result.data;calculating=false;calculationReady=true;derivedMetrics=S.is(p)?S.metrics(p,analysis,result.values,format):M.metrics(p,analysis==='time'?null:p.bodeInput);if(M.usesNetwork(p)&&analysis==='bode')derivedMetrics.push(...M.curveMetrics(data));
      quantityControls();renderLegend();
      const characteristic=S.characteristic(analysis),xy=analysis==='xy';
      plot.set({data:xy?data.slice().sort((a,b)=>a.x-b.x):data,parametric:xy,scope:analysis==='time',defaultSplitY:p.type!=='half-adder',namedMeasurementPoints:guidedMeasureTraces.length>0,scopeKey:projectEpoch+':'+project.experiment,landmarks:landmarks(p,analysis),baselineSettings:copy(p),wave:analysis==='time'?copy(p.wave1):null,dcBaseline:result.baselineDC,pulse:analysis==='time'&&p.wave1.kind==='pulse'?copy(p.wave1):null,series:series(),logX:analysis==='bode',phaseSeries:bodePhaseSeries(),logY:analysis==='diodeIV',yLabel:xy?'V_out':characteristic?'Iᴅ':undefined,xUnit:xy||characteristic?'V':project.analysis==='bode'?'Hz':project.analysis==='charge'?'C':project.analysis==='vtc'?'Vpp':'s',xLabel:xy?'V_in':characteristic?characteristic.xLabel:project.analysis==='bode'?'Frequenza':project.analysis==='charge'?'Carica iniettata Qin':project.analysis==='vtc'?'Ingresso':'Tempo',yUnit:characteristic?'A':project.analysis==='bode'?(quantity==='phase'?'°':'dB'):project.analysis==='vtc'?'Vpp':quantity==='current'?'A':'V',noZero:analysis==='bode'||analysis==='diodeIV',guides:plotGuides(p,analysis)});
      drawDiagram(p);measurements();if(guidedProbe.enabled)loadProbeSamples();
      $('timeline').hidden=project.analysis!=='time';
      $('calculationStatus').textContent=xy?'V_out rispetto a V_in':project.analysis==='bode'?'Piccolo segnale':project.analysis==='charge'?'Linearità in carica · '+data.length+' impulsi':project.analysis==='vtc'?'Vpp a regime · '+data.length+' ampiezze':characteristic?characteristic.status:S.is(p)?'Transitorio · '+data.length.toLocaleString('it-IT')+' punti':(p.type==='rc'?'Rete RC':'Operazionale '+(p.opamp==='ideal'?'ideale':'a polo dominante'))+' · '+data.length.toLocaleString('it-IT')+' punti';
      const clipped=project.analysis!=='bode'&&data.some(d=>d.clipped);
      const zeroCommon=!M.real(p)&&p.type==='difference'&&project.analysis!=='time'&&p.bodeInput==='common'&&!Number.isFinite(M.coefficients(p).cmrr);
      const settling=p.type==='half-wave-rc'&&analysis==='time'&&result.values?.settled===false;
      $('resultNotice').hidden=!clipped&&!zeroCommon&&!settling;
      $('resultNotice').textContent=settling?'I massimi o minimi degli ultimi due periodi differiscono. Aumenta la durata per misurare il ripple a regime.':clipped?(p.opamp==='physical'?'Uno o più limiti fisici sono attivi (alimentazione, slew rate o corrente). I valori si modificano nell’operazionale.':'Saturazione nella retroazione: escursione ±'+format(p.rail-p.headroom,'V')+'.'):zeroCommon?'Rapporti resistivi bilanciati: il modo comune si annulla nel modello. Introduci una differenza tra R₄/R₃ e Rf/R₁ per misurare un CMRR finito.':'';
      $('rotateComponent').disabled=S.is(p)?!realDiagram.doc.components.some(part=>part.id===selected&&!part.benchRole&&['R','C','L'].includes(part.type)):!(M.isRadiation(p)?M.radiation.fields(p).some(([k])=>k===selected):['R','C','R1','Rf','R3','R4','C1','Rg'].includes(selected));
      showErrors({});emitState(true);
    }catch(error){if(revision!==calculationRevision)return;calculating=false;$('exportCSV').disabled=true;$('exportSVG').disabled=true;studentCalculationError=error.name==='AbortError'?'':error.message;$('calculationStatus').textContent=error.name==='AbortError'?'Calcolo annullato':'Calcolo non disponibile';measurements();if(error.name!=='AbortError')toast('Calcolo non disponibile: '+error.message,true);}
    finally{if(revision===calculationRevision)$('guidedCancel').textContent='Ricalcola';}
  }
  function windowStatistics(){
    const panel=$('guidedStats'),picker=$('guidedStatsTrace'),result=$('guidedStatsResult');
    panel.hidden=project.analysis!=='time'||!calculationReady||!plot.dual;
    if(panel.hidden||!panel.open)return;
    const available=plot.series.filter(t=>data.some(row=>Number.isFinite(row[t.key])));
    const selectedKey=picker.value;
    if(picker.options.length!==available.length||available.some((t,i)=>picker.options[i]?.value!==t.key||picker.options[i]?.text!==t.label)){
      picker.replaceChildren(...available.map(t=>{const el=document.createElement('option');el.value=t.key;el.textContent=t.label;return el;}));
      picker.value=available.some(t=>t.key===selectedKey)?selectedKey:available.find(t=>t.key==='out')?.key??available[0]?.key??'';
    }
    const key=picker.value,p=params(),unit=available.find(t=>t.key===key)?.unit||plot.config.yUnit;
    const start=plot.cursorA.x,end=plot.cursorB.x,m=window.LabMeasurements.stats(data,key,start,end);
    const ref=key==='out'&&unit==='V'&&(p.wave1.kind==='pulse'||p.baselineMode&&p.baselineMode!=='auto')?
      window.LabMeasurements.reference(data,key,p.wave1,p,lastSimulationResult?.baselineDC?.out,Math.min(start,end)):null;
    $('guidedStatsBaselineLabel').hidden=!ref;
    if(!m){result.textContent='Sposta A e B su due istanti distinti della traccia.';return;}
    const relative=ref&&$('guidedStatsBaseline').checked,value=relative?ref.value:0,complete=m.coverage>=1-1e-9;
    const items=[['Media',format(m.mean,unit,5)],['RMS',format(m.rms,unit,5)],['Picco-picco',format(m.pp,unit,5)],
      [relative?'Area dalla baseline':'Integrale',complete?format((m.mean-value)*(m.to-m.from),unit==='A'?'C':unit+'·s',5):'—']];
    result.replaceChildren(...items.map(([label,reading])=>{
      const el=document.createElement('span');el.textContent=label+' · '+reading;return el;
    }));
    if(relative||!complete){
      const note=document.createElement('small');note.textContent=[relative?'Baseline: '+format(value,unit,5):'',!complete?'Copertura '+format(m.coverage*100,'%',4):''].filter(Boolean).join(' · ');
      result.append(note);
    }
  }
  $('guidedStats').addEventListener('toggle',windowStatistics);
  $('guidedStatsTrace').addEventListener('change',windowStatistics);
  $('guidedStatsBaseline').addEventListener('change',windowStatistics);
  function cursor(d,_fraction,cursors){
    if(project.analysis==='time'){
      const [from,to]=readingRange(),slider=$('timeCursor');
      slider.value=Math.round(Number(slider.getAttribute('max'))*Math.max(0,Math.min(1,(d.x-from)/(to-from))));
      if(playback.running&&playback.mode==='continuous'&&performance.now()-lastContinuousReadout<200)return;
      lastContinuousReadout=performance.now();
      const instant=format(d.x,'s',5)+(d.x<from||d.x>to?' · fuori vista':'');
      $('readingCursorLabel').textContent=cursors?'Cursore '+cursors.active.toUpperCase():'Cursore';
      $('readingTime').textContent=instant;slider.setAttribute('aria-valuetext',instant);
      $('readingFrom').textContent=format(from,'s',5);$('readingTo').textContent=format(to,'s',5);
    }
    const p=params();let rows;
    if(project.analysis==='time'){
      const traces=series(),classes={vin:'input-value',vin2:'second-input-value',out:'primary-value'};
      rows=[['Tempo',format(d.x,'s',4)]];
      if(guidedMeasureTraces.length){
        for(const trace of traces.filter(t=>t.visible))rows.push([trace.label,format(d[trace.key],'V',4),classes[trace.key]]);
      }else{
        const label=(key,fallback)=>traces.find(t=>t.key===key)?.label||fallback;
        rows.push([label('vin','Ingresso · V₁'),format(d.vin,'V',4),classes.vin]);
        if(secondInput(p))rows.push([label('vin2','Ingresso 2 · V₂'),format(d.vin2,'V',4),classes.vin2]);
        rows.push([label('out','Uscita · OUT'),format(d.out,'V',4),classes.out]);
      }
      const output=traces.find(t=>t.key==='out');
      if(!guidedMeasureTraces.length||output?.visible){
        const ref=window.LabMeasurements.reference(data,'out',p.wave1,p,lastSimulationResult?.baselineDC?.out,d.x);
        const outputLabel=guidedMeasureTraces.length?output.label:'OUT';
        if(ref)rows.push([ref.label,format(ref.value,'V',4)],[outputLabel+' − baseline',format(d.out-ref.value,'V',4)]);
      }
      if(quantity==='current'&&p.type==='rc')rows.push(['Corrente',format(d.current,'A',4),'primary-value']);
    }
    else if(project.analysis==='bode')rows=[['Frequenza',format(d.x,'Hz',4)],['Guadagno',d.magnitude===0?'0 V/V':format(d.magnitude,'',4)+' V/V','primary-value'],['Modulo',d.magnitude===0?'−∞ dB':format(d.db,'dB',4)],['Fase',format(d.phase,'°',4)]];
    if(project.analysis==='bode'&&Object.hasOwn(d,'preDb')){
      for(const [key,label] of [['pre','PRE'],['shaper','SHAPER']])rows.push(
        [label+' · Modulo',format(d[key+'Db'],'dB',4)],[label+' · Fase',format(d[key+'Phase'],'°',4)]);
    }
    if(S.isCharacteristic(project.analysis))rows=[[S.characteristic(project.analysis).xLabel,format(d.x,'V',4)],['Corrente Iᴅ',format(d.out,'A',4),'primary-value'],...familySeries().filter(t=>Number.isFinite(d[t.key])).map(t=>[t.label,format(d[t.key],'A',4)]),...(project.analysis==='diodeIV'?[['Fit',format(d.linear,'A',4)],['Residuo',format(d.residual,'A',4)]]:[])];
    else if(project.analysis==='charge')rows=[['Qin nominale',format(d.x,'C',4)],['Durata impulso',format(d.width,'s',4)],['Baseline',format(d.baseline,'V',4)],['V_max assoluto',format(d.maximum,'V',4)],['Picco − baseline',format(d.out,'V',4)],['Residuo dal fit',format(d.residual,'V',4)]];
    else if(project.analysis==='xy')rows=[['V_in',format(d.x,'V',4)],['V_out',format(d.out,'V',4),'primary-value'],['Tempo',format(d.time,'s',4)]];
    else if(!rows)rows=[['Ingresso',format(d.x,'V',4)+'pp'],['Uscita',format(d.out,'V',4)+'pp','primary-value'],['Risposta lineare',format(d.linear,'V',4)+'pp']];
    if(cursors){const {a,b}=cursors,u=project.analysis==='time'?'s':project.analysis==='bode'?'Hz':project.analysis==='charge'?'C':S.isCharacteristic(project.analysis)||project.analysis==='xy'?'V':'Vpp';rows=[['A',format(a.x,u,4)],['B',format(b.x,u,4)],['Δ'+(project.analysis==='time'?'t':project.analysis==='bode'?'f':project.analysis==='charge'?'Q':'IN'),format(b.x-a.x,u,4)],...[...plot.series,...(plot.config.phaseSeries||[])].flatMap(t=>{const unit=project.analysis==='bode'?(/phase$/i.test(t.key)?'°':'dB'):quantity==='current'||S.isCharacteristic(project.analysis)?'A':'V';return[[t.label+' A / B',format(a[t.key],unit,4)+' / '+format(b[t.key],unit,4)],['Δ '+t.label,format(b[t.key]-a[t.key],unit,4)]];})];}
    guidedProbe.update();windowStatistics();
    $('readout').innerHTML=rows.map(([label,value,cls=''])=>`<div class="${cls}"><span>${esc(label)}</span><strong>${value}</strong></div>`).join('');
  }
  function presetCandidate(key,base=project){
    const next=copy(base);let p=copy(next.circuits[M.CATALOG.find(c=>c.id===next.experiment).type]);const w=p.wave1;
    if(M.semiconductor.is(p)){const trial=M.semiconductor.applyPreset(p,key);p=trial.parameters;next.analysis=trial.analysis;}else if(M.isRadiation(p)){const trial=M.radiation.applyPreset(p,key);p=trial.parameters;next.analysis=trial.analysis;}else if(p.type==='rc'){
      if(['cycle','charge','discharge'].includes(key)){w.kind=key;p.initial=key==='discharge'?w.level:0;}
      if(['square','ideal','direct','probe'].includes(key)){Object.assign(w,{kind:'square',frequency:50,vpp:4,offset:2,phase:0});p.initial=0;}
      if(['ideal','direct','probe'].includes(key)){if(p.bench){p.bench=window.BenchModel.config(p.bench);p.bench.mode=key==='ideal'?'ideal':'real';for(const ch of p.bench.channels){ch.enabled=true;ch.kind=key==='probe'?'probe10':'direct';ch.coupling='dc';}}p.instrument=key;if(key==='direct'){p.scopeR=1e6;p.scopeC=120e-12;}if(key==='probe'){p.scopeR=10e6;p.scopeC=12e-12;}p.rg=50;}
      if(key==='cutoff')Object.assign(w,{kind:'sine',frequency:M.rcSummary(p).cutoff,vpp:2,offset:0});
      next.analysis='time';
    }else if(p.type==='inverting'){
      Object.assign(w,{kind:'sine',frequency:1000,offset:0,vpp:key==='saturation'?10:key==='vtc'?.2:1});
      next.analysis=key==='vtc'?'vtc':key==='bode'?'bode':'time';p.fmin=30;p.fmax=1e6;
    }else if(p.type==='derivative'){
      const fc=1/(2*Math.PI*p.R1*p.C1);Object.assign(w,{kind:key==='triangle'?'triangle':'sine',vpp:1,frequency:key==='triangle'?Math.min(500,fc/25):1000,offset:0});next.analysis=key==='bode'?'bode':'time';p.fmin=30;p.fmax=1e6;
    }else{
      Object.assign(w,{kind:'sine',vpp:1,frequency:1000,offset:0,phase:0});Object.assign(p.wave2,{kind:'square',vpp:2,frequency:100,offset:0,phase:0});p.drive='independent';
      if(key==='offset1')w.offset=1;if(key==='offsetBoth'){w.offset=1;p.wave2.offset=1;}
      if(key==='a1'){p.drive='v1';p.bodeInput='v1';}if(key==='a2'){p.drive='v2';p.bodeInput='v2';}
      if(key==='common'||key==='mismatch'){p.drive='common';p.bodeInput='common';if(key==='mismatch')p.R4=p.Rf*1.01;}
      if(key==='differential'){p.drive='differential';p.bodeInput='differential';}next.analysis='time';
    }
    p.autoTime=true;next.circuits[p.type]=M.normalizeTime(p);window.GuidedTrials.select(next,key,M.CATALOG);return M.parse(M.serialize(next));
  }
  function applyPreset(key){
    if(!applyFields())return false;
    project=presetCandidate(key);projectEpoch++;quantity=project.analysis==='bode'?'both':'voltage';
    renderNavigation();renderInspector();calculate();persist();revealBode();
    return true;
  }
  function stopPlayback(){playback.pause();}
  function readingRange(){return [Math.max(plot.domain[0],plot.view[0]),Math.min(plot.domain[1],plot.view[1])];}
  function readingPosition(){return plot.toDomain(plot.cursor.x);}
  function moveReading(time){
    const data=plot.data,[from,to]=readingRange();
    const nearest=window.LabMeasurements.nearest(data,time);
    const inside=sample=>sample.x>=from&&sample.x<=to;
    const sample=nearest.x<from?data.find(inside):nearest.x>to?data.findLast(inside):nearest;
    plot.inspectDomain(time,false,sample??nearest);
  }
  function canRead(){return valid&&calculationReady&&!calculating&&project.analysis==='time'&&plot.data.length>0;}
  function holdReading(){stopPlayback();plot.lockHover=true;}
  function manualReading(direction){
    if(!canRead())return;holdReading();const range=readingRange();moveReading(direction===0?range[0]:window.ReadingPlayback.step(readingPosition(),range,direction));
  }
  function play(){
    if(playback.running){holdReading();return;}if(!canRead())return;
    plot.lockHover=true;
    const range=readingRange();
    if(readingPosition()<range[0])moveReading(range[0]);
    playback.start(readingPosition(),range);
  }

  let showSchematicDetails=false,schematicType;
  for(const [id,pinout] of [['guidedOpampSupply',window.OpampPinout],['guidedMosSupply',window.MosPinout]]){
    $(id+'Plus').textContent='pin '+pinout.supply.positive;
    $(id+'Minus').textContent='pin '+pinout.supply.negative;
  }
  function renderOpampPinout(type,ids){
    const {sections}=window.OpampPinout;
    const parts=window.OpampPinout.forParts(ids,type,project.assemblyStudy?.sectionsPerChip);
    const table=$('guidedOpampPinout'),list=$('guidedOpampPinList'),used=new Map();
    for(const {id,section} of parts){
      if(!used.has(section))used.set(section,[]);
      used.get(section).push(id);
    }
    const html=[...used].map(([section,members])=>{
      const {plus,minus,out}=sections[section];
      return `<tr><th scope="row">Sezione ${section} <small>${members.map(esc).join(', ')}</small></th><td>${plus}</td><td>${minus}</td><td>${out}</td></tr>`;
    }).join('');
    if(list.innerHTML!==html)list.innerHTML=html;
    table.hidden=!parts.length;
    if(table.hidden)table.open=false;
  }
  function schematicModel(doc,p,showDetails=false){
    const full=networkDiagram(p)?M.network(p,S.is(p)?doc.analysis:doc.analysis==='time'?null:p.bodeInput):M.circuit(doc);
    const hasDetails=window.GuidedSchematic.hasModelDetails(full,p.type);
    const d=hasDetails&&showDetails?full:window.GuidedSchematic.layout(full,p.type,p);
    d.compactComponentLabels=true;
    const opamps=full.components.filter(part=>part.type==='U').map(part=>part.id);
    const {forParts,terminals}=window.OpampPinout;
    const parts=forParts(opamps,p.type,doc.assemblyStudy?.sectionsPerChip);
    d.opampPinLabels=Object.fromEntries(parts.flatMap(({id,pins})=>Object.entries(pins).map(([pin,number])=>[
      id+':'+pin,{...terminals[pin],number}
    ])));
    const traces=doc.analysis==='time'&&S.extra.is(p.type)?window.GuidedMeasurePoints.describe(p,full):[];
    if(traces.length){
      d.guidedMeasurePoints=window.GuidedMeasurePoints.markers(traces,d);
      d.guidedMeasureColors=colors;
    }
    const pinout=window.MosPinout.transistors(d,p.type);
    d.mosPinLabels=Object.fromEntries(pinout.flatMap(({id,pins})=>pins.map(pin=>[id+':'+pin.terminal,pin])));
    d.settings.analysis=doc.analysis==='bode'?'bode':S.isCharacteristic(doc.analysis)?'dc':'time';
    for(const c of d.components)if(doc.layouts[p.type]?.[c.id])Object.assign(c,doc.layouts[p.type][c.id]);
    return {d,hasDetails,opamps,traces,pinout};
  }
  const supportsGuidedProbe=p=>project.analysis==='time'&&['derivative','bridge-rectifier','common-source'].includes(p.type);
  function drawDiagram(p=params()){
    $('guidedSchematicProbe').hidden=!supportsGuidedProbe(p);
    const real=networkDiagram(p)||(supportsGuidedProbe(p)&&guidedProbe.enabled),wasHidden=$('realSchematic').hasAttribute('hidden');$('realSchematic').toggleAttribute('hidden',!real);$('schematic').toggleAttribute('hidden',real);
    if(schematicType!==p.type){showSchematicDetails=false;schematicType=p.type;}
    const details=$('guidedSchematicDetails'),mosTable=$('guidedMosPinout');
    guidedMeasureTraces=[];
    if(!real){
      mosTable.hidden=true;mosTable.open=false;details.hidden=true;
      renderOpampPinout(p.type,p.type==='rc'?[]:['U1']);
      diagram.render(p,project.layouts[p.type]||{},selected);return;
    }
    const {d,hasDetails,opamps,traces,pinout}=schematicModel(project,p,showSchematicDetails);
    details.hidden=!hasDetails;
    details.setAttribute('aria-pressed',String(hasDetails&&showSchematicDetails));
    renderOpampPinout(p.type,opamps);
    guidedMeasureTraces=traces;
    const pinList=$('guidedMosPinList');
    const labels=pinout.map(({id,pins})=>{
      const {g,d,s}=Object.fromEntries(pins.map(({terminal,number})=>[terminal,number]));
      return `<tr><th scope="row">${esc(id)}</th><td>${g}</td><td>${d}</td><td>${s}</td></tr>`;
    }).join('');
    if(pinList.innerHTML!==labels)pinList.innerHTML=labels;
    mosTable.hidden=!pinout.length;
    if(mosTable.hidden)mosTable.open=false;
    const id=p.type==='rc'&&selected==='R'?'R1':p.type==='rc'&&selected==='C'?'C1':selected;
    realDiagram.render(d,id?{kind:'component',id}:null,'select',null,false);
    syncMeasurementHighlight();
    if(wasHidden)requestAnimationFrame(()=>realDiagram.fit());
  }
  const activeDiagram=()=>$('realSchematic').hasAttribute('hidden')?diagram:realDiagram;
  function schematicDrawing(d,type,real){
    if(real){
      if(!d.doc)return null;
      return {svg:d.svg,root:d.svg,doc:d.doc,pin:ref=>d.port(ref),wire:w=>d.route(w),
        probes:d.doc.probes,part:id=>d.doc.components.find(part=>part.id===id)};
    }
    const pin=ref=>{
      const [part,terminal]=ref.split(':');
      const id=window.StudentTools.schematicId(type,part);
      if(!d.components[id])return null;
      return d.terminal(id,terminal==='p'?'a':terminal==='n'?'b':terminal);
    };
    const probes=type==='rc'?{input:'R1:a',output:'C1:a'}:{input:'V1:p',output:'U1:out'};
    return {svg:d.svg,root:d.svg.querySelector('#diagramScene'),pin,probes,
      part:id=>d.components[window.StudentTools.schematicId(type,id)]};
  }
  function measurementDrawing(){
    const d=activeDiagram();
    return schematicDrawing(d,params().type,d===realDiagram);
  }
  function withSchematicDrawing(doc,use){
    const same=doc.experiment===project.experiment;
    const type=M.CATALOG.find(entry=>entry.id===doc.experiment).type,p=doc.circuits[type];
    const real=networkDiagram(p)||(same&&supportsGuidedProbe(p)&&guidedProbe.enabled);
    const stage=document.createElement('div');
    stage.className='schematic-export-stage';
    stage.setAttribute('inert','');
    stage.setAttribute('aria-hidden','true');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.dataset.exportSchematic=real?'real':'ideal';
    stage.append(svg);document.body.append(stage);
    try{
      const renderer=real?new window.FreeCanvas(svg,null):new window.LabDiagram(svg,null);
      if(real)renderer.render(schematicModel(doc,p,same&&showSchematicDetails).d,null,'select',null);
      else renderer.render(p,doc.layouts[type]||{});
      return use(schematicDrawing(renderer,type,real));
    }finally{stage.remove();}
  }
  function schematicForExport(doc){
    const live=activeDiagram().svg;
    if(doc.experiment===project.experiment&&live.getBoundingClientRect().width>0)return window.PlotExport.schematicImage(live);
    return withSchematicDrawing(doc,({svg})=>window.PlotExport.schematicImage(svg));
  }
  function fitDiagram(){
    drawDiagram();
    const size=$('schematicStage').getBoundingClientRect();
    diagramFitPending=size.width<1||size.height<1;
    if(!diagramFitPending)activeDiagram().fit();
  }
  function selectReal(kind,id){if(kind!=='component'){clearSelection();return;}const c=realDiagram.doc.components.find(c=>c.id===id);if(c?.benchRole){selected=id;drawDiagram();document.dispatchEvent(new CustomEvent('open-bench',{detail:{part:id}}));return;}selectComponent(params().type==='rc'&&id==='R1'?'R':params().type==='rc'&&id==='C1'?'C':id);}
  const realDiagram=new window.FreeCanvas($('realSchematic'),{select:selectReal,pin:ref=>selectReal('component',ref.split(':')[0]),move:(id,x,y)=>{const c=realDiagram.doc.components.find(c=>c.id===id);(project.layouts[params().type]??={})[id]={x,y,rotation:c.rotation};drawDiagram();persist();},moveWire:()=>drawDiagram(),moveGroup:()=>drawDiagram(),region:()=>clearSelection(),add:()=>toast('Aggiungi componenti dall’editor libero.'),zoom:value=>{if(networkDiagram(params()))$('diagramZoom').textContent=value+'%';}});
  const diagram=new window.LabDiagram($('schematic'),{select:selectComponent,deselect:clearSelection,move:(id,value)=>{const type=params().type;(project.layouts[type]??={})[id]=value;persist();},zoom:value=>$('diagramZoom').textContent=value+'%'});
  document.addEventListener('keydown',e=>{if(e.key!=='Escape'||e.defaultPrevented||window.circuitEditor?.active||e.target.closest('select,dialog')||document.querySelector('dialog[open]:not(.student-tool)'))return;clearSelection();});
  let lastContinuousReadout=0;
  const plot=new window.LabPlot($('plot'),cursor);
  const probeTasks=new window.CircuitTasks();
  let probeDocument=null,probeSamples=null;
  const guidedProbe=new window.SchematicProbe($('guidedSchematicProbe'),realDiagram,{
    document:()=>probeDocument,
    sample:()=>{
      if(!calculationReady||!probeSamples?.length||!plot.cursor)return null;
      const time=plot.cursor.x,index=plot.data.indexOf(plot.cursor);
      const direct=probeSamples.length===plot.data.length&&probeSamples[index]?.x===time?probeSamples[index]:null;
      const row=direct||window.LabMeasurements.nearest(probeSamples,time);
      return row?{...row,probeTime:true}:null;
    },
    onToggle:enabled=>{
      if(!enabled){probeTasks.cancel();probeDocument=null;probeSamples=null;}
      drawDiagram();
      if(enabled&&calculationReady)loadProbeSamples();
    }
  });
  async function loadProbeSamples(){
    probeTasks.cancel();probeSamples=null;
    if(!guidedProbe.enabled||!supportsGuidedProbe(params()))return;
    const generation=calculationRevision;
    try{
      probeDocument=M.circuit(project);guidedProbe.update();
      const result=await probeTasks.run('time',{doc:probeDocument});
      if(!guidedProbe.enabled||generation!==calculationRevision)return;
      probeSamples=result.data;guidedProbe.update();
    }catch(error){if(error.name!=='AbortError'&&generation===calculationRevision)guidedProbe.output.textContent=error.message;}
  }
  const playback=new window.ReadingPlayback({write:moveReading,onState:running=>{
    if(plot.playbackActive===running)return;
    plot.playbackActive=running;
    $('playButton').toggleAttribute('data-playing',running);
    $('playButton').querySelector('use').setAttribute('href',running?'#i-pause':'#i-play');
    $('playButton').querySelector('span').textContent=running?'Pausa':'Riproduci';
    if(!running&&plot.data.length)plot.drawCursor();
  }});
  for(const type of ['pointerdown','wheel','keydown'])$('plot').addEventListener(type,()=>{stopPlayback();plot.lockHover=false;plot.syncControls();},{capture:true});
  plot.timePan.addEventListener('input',stopPlayback,{capture:true});
  function unlockReading(){stopPlayback();plot.lockHover=false;plot.syncControls();}
  for(const controls of [plot.controls,plot.scopeControls])controls.addEventListener('click',unlockReading,{capture:true});
  plot.scopeControls.addEventListener('change',unlockReading,{capture:true});
  plot.divisionFields.addEventListener('input',unlockReading,{capture:true});
  plot.scopeControls.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.matches('.plot-division input'))unlockReading();},{capture:true});
  document.addEventListener('student-plot-details-closed',stopPlayback);

  $('circuitList').addEventListener('click',e=>{if(e.target.closest('[data-open-editor]')){window.circuitEditor?.open();return;}const b=e.target.closest('[data-experiment]');if(b&&activate(b.dataset.experiment))document.dispatchEvent(new Event('guided-experience-selected'));});
  $$('[data-panel]').forEach(b=>b.addEventListener('click',()=>{if(!applyFields())return;panel=b.dataset.panel;renderInspector();}));
  function changeAnalysis(value){if(!M.analyses(params()).some(([key])=>key===value))return;if(!applyFields()){const select=$('guidedAnalysis');if(select)select.value=project.analysis;return;}project.analysis=value;panel='analysis';quantity=value==='bode'?'both':'voltage';renderNavigation();renderInspector();$('inspectorContent').parentElement.scrollTop=0;calculate();persist();revealBode();}
  $$('[data-analysis]').forEach(b=>b.addEventListener('click',()=>changeAnalysis(b.dataset.analysis)));
  $('editButton').addEventListener('click',()=>{const open=$('appLayout').classList.contains('inspector-closed');setInspector(open);if(open)$('inspectorTitle').focus({preventScroll:true});});
  function showTrials(){
    setInspector(true);
    const list=$('diodePresetList');
    const target=params().type==='diode-iv'
      ? $('diodePresetGroup').querySelector('button[aria-current=true]')||list.querySelector('button')
      : $('sheetPreset');
    target?.focus();
  }
  $('activeTrial').addEventListener('click',()=>{
    if(window.BreadboardWorkbench?.isActive()){
      if(!window.BreadboardWorkbench.prepare())return;
      window.BreadboardWorkbench.setMode(false);
    }
    showTrials();
    if(params().type!=='diode-iv')$('sheetPresetMenu').open=true;
  });
  $('closeInspector').addEventListener('click',()=>{setInspector(false);const target=$('editButton').getBoundingClientRect().width?$('editButton'):$('activeTrial');target.focus();});
  $('inspectorContent').addEventListener('input',e=>{if(e.target.matches('[data-field]')){clearTimeout(debounce);debounce=setTimeout(()=>applyFields(),140);}});
  $('inspectorContent').addEventListener('change',e=>{
    const el=e.target;
    if(el.id==='guidedAnalysis')changeAnalysis(el.value);
    else if(el.matches('[data-unit]')){const physical=globalThis.StudentTools?globalThis.StudentTools.readQuantity(el.parentElement.querySelector('input'),Number(el.dataset.previous)):Number(el.parentElement.querySelector('input').value)*Number(el.dataset.previous),factor=Number(el.value);units[el.dataset.unit]=factor;el.dataset.previous=String(factor);el.parentElement.querySelector('input').value=window.StudentTools.displayQuantity(physical/factor);applyFields();}
    else if(el.matches('[data-select]')){const path=el.dataset.select;if(applyFields(true,path)&&path==='baselineMode')$('inspectorContent').querySelector('[data-select="baselineMode"]')?.focus({preventScroll:true});}
    else if(el.matches('[data-check]'))applyFields(true);
    else if(el.matches('[data-field]')){applyFields();}
  });
  $('inspectorContent').addEventListener('click',e=>{if(e.target.closest('#balanceResistors')){const p=params();p.R3=p.R1;p.R4=p.Rf;renderInspector();calculate();persist();}});
  $('resetCircuit').addEventListener('click',()=>{projectEpoch++;project.circuits[current().type]=M.defaults(current().type);window.GuidedTrials.select(project,'',M.CATALOG);delete project.layouts[current().type];selected=null;for(const key of Object.keys(units))delete units[key];renderInspector();fitDiagram();calculate();persist(true);toast('Valori iniziali ripristinati.');});
  $('rotateComponent').addEventListener('click',()=>{if(!networkDiagram(params())){diagram.rotate();return;}const id=params().type==='rc'&&selected==='R'?'R1':params().type==='rc'&&selected==='C'?'C1':selected,c=realDiagram.doc.components.find(c=>c.id===id);if(c&&['R','C','L'].includes(c.type)){(project.layouts[params().type]??={})[id]={x:c.x,y:c.y,rotation:(c.rotation+90)%360};drawDiagram();persist();}});
  $('diagramIn').addEventListener('click',()=>{
    const drawing=activeDiagram();
    if(narrowViewport.matches&&drawing===realDiagram){
      const height=drawing.svg.querySelector('.part-value')?.getBoundingClientRect().height;
      // Bring schematic text up to reading size in one step from a dense overview.
      if(height>0&&height<10){drawing.zoom(14/height);return;}
    }
    drawing.zoom(1.2);
  });
  $('diagramOut').addEventListener('click',()=>activeDiagram().zoom(1/1.2));
  $('diagramFit').addEventListener('click',()=>activeDiagram().fit());
  $('guidedSchematicDetails').addEventListener('click',()=>{
    showSchematicDetails=!showSchematicDetails;
    if(!showSchematicDetails)selected=null;
    fitDiagram();
  });
  $('resetLayout').addEventListener('click',()=>{delete project.layouts[params().type];fitDiagram();drawDiagram();persist();});
  function setWorkspaceView(view){
    const main=$('appLayout').querySelector('.workbench');main.dataset.workbenchView=view;
    $('guidedBoth').hidden=view!=='both';
    for(const choice of $$('[data-workspace-choice]'))choice.setAttribute('aria-pressed',String(choice.dataset.workspaceChoice===view));
    $('showGuidedSchematic').hidden=view!=='plot';
    $('showGuidedPlot').hidden=view!=='circuit';
    document.dispatchEvent(new Event('circuit-lab-view'));if(view==='circuit')stopPlayback();requestAnimationFrame(()=>{if(view!=='plot'){if(diagramFitPending)fitDiagram();else{const d=activeDiagram();d.transform?d.transform():d.draw();}}if(view!=='circuit')plot.draw();});
  }
  const viewKey=()=>narrowViewport.matches?'circuit-lab-view-compact':'circuit-lab-view-wide';
  function loadView(){
    let view;
    try{view=localStorage.getItem(viewKey());}catch{}
    setWorkspaceView(['circuit','plot'].includes(view)?view:'both');
  }
  function chooseView(view){
    setWorkspaceView(view);
    try{localStorage.setItem(viewKey(),view);}catch{}
    if(view!=='plot')requestAnimationFrame(fitDiagram);
  }
  for(const choice of $$('[data-workspace-choice]'))choice.addEventListener('click',()=>{
    chooseView(choice.dataset.workspaceChoice);
    if(choice.hidden)$('guidedBoth').focus({preventScroll:true});
  });
  for(const [closeId,restoreId,view] of [['toggleSchematic','showGuidedSchematic','plot'],['hideGuidedPlot','showGuidedPlot','circuit']]){
    $(closeId).addEventListener('click',()=>{chooseView(view);$(restoreId).focus();});
  }
  function revealBode(){
    if(project.analysis!=='bode'||window.BreadboardWorkbench?.isActive())return;
    if($('guidedPlotPane').closest('.workbench').dataset.workbenchView==='circuit')setWorkspaceView('both');
    requestAnimationFrame(()=>$('plot').scrollIntoView?.({block:'nearest'}));
  }
  $('plotIn').addEventListener('click',()=>{stopPlayback();plot.zoom(1.6);});$('plotOut').addEventListener('click',()=>{stopPlayback();plot.zoom(1/1.6);});$('plotFit').addEventListener('click',()=>{stopPlayback();plot.fit();});
  $('plotQuantity').addEventListener('change',()=>{
    quantity=$('plotQuantity').value;
    if(project.analysis==='bode'&&calculationReady){
      renderLegend();
      plot.set({...plot.config,yUnit:quantity==='phase'?'°':'dB',series:series(),phaseSeries:bodePhaseSeries(),landmarks:landmarks(params(),'bode')});
    }else calculate();
  });
  $('plotLegend').addEventListener('pointerover',event=>{
    if(event.pointerType!=='mouse')return;
    hoveredMeasurementTrace=event.target.closest('[data-trace]')?.dataset.trace;
    syncMeasurementHighlight();
  });
  $('plotLegend').addEventListener('pointerout',event=>{
    if(event.pointerType!=='mouse')return;
    const button=event.target.closest('[data-trace]');
    if(button?.contains(event.relatedTarget))return;
    hoveredMeasurementTrace=null;syncMeasurementHighlight();
  });
  $('plotLegend').addEventListener('focusin',()=>{hoveredMeasurementTrace=null;syncMeasurementHighlight();});
  $('plotLegend').addEventListener('focusout',()=>requestAnimationFrame(syncMeasurementHighlight));
  $('plotLegend').addEventListener('click',e=>{
    const button=e.target.closest('[data-trace]');if(!button)return;
    stopPlayback();
    const key=button.dataset.trace,traces=series(),trace=traces.find(d=>d.key===key);
    if(!trace)return;
    if(trace.visible&&traces.filter(d=>d.visible).length===1){toast('Mantieni visibile almeno una traccia.');return;}
    if(trace.locations)guidedTraceVisibility.set(guidedTraceId(key),!trace.visible);
    else visible[key]=!trace.visible;
    renderLegend();if(project.analysis==='bode')plot.set({...plot.config,series:series(),phaseSeries:bodePhaseSeries()});else plot.updateSeries(series());syncMeasurementHighlight();
  });
  function seekReading(fraction){
    holdReading();const [from,to]=readingRange();moveReading(from+fraction*(to-from));
  }
  $('timeCursor').addEventListener('input',event=>{
    if(canRead())seekReading(Number(event.target.value)/Number(event.target.getAttribute('max')));
  });
  $('timeCursor').addEventListener('keydown',event=>{
    if(!canRead()||!['Home','End'].includes(event.key))return;
    event.preventDefault();seekReading(event.key==='Home'?0:1);
  });
  $('timeCursor').addEventListener('pointerdown',()=>{
    if(!canRead())return;
    const value=readingPosition(),[from,to]=readingRange();
    if(value<from||value>to)seekReading(value<from?0:1);
  });
  $('playButton').addEventListener('click',play);$('readingStart').addEventListener('click',()=>manualReading(0));$('readingBack').addEventListener('click',()=>manualReading(-1));$('readingNext').addEventListener('click',()=>manualReading(1));
  $('readingDelay').addEventListener('change',()=>playback.setDelay(Number($('readingDelay').value)));
  $('readingMode').addEventListener('change',()=>{
    playback.setMode($('readingMode').value);
    $('readingDelayLabel').textContent=playback.mode==='continuous'?'Tempo per avanzare dell’1%':'Intervallo fra passi';
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlayback();});
  let resizeStart;
  function resizeSchematic(height){
    const workbench=$('schematicStage').closest('.workbench'),available=workbench.getBoundingClientRect().height;
    const maximum=window.matchMedia('(max-width:760px)').matches?620:Math.max(620,available-100);
    document.documentElement.style.setProperty('--guided-height',Math.max(156,Math.min(maximum,height))+'px');
  }
  $('paneDivider').addEventListener('pointerdown',e=>{resizeStart={y:e.clientY,height:$('schematicStage').getBoundingClientRect().height};$('paneDivider').setPointerCapture(e.pointerId);});
  $('paneDivider').addEventListener('pointermove',e=>{if(resizeStart)resizeSchematic(resizeStart.height+e.clientY-resizeStart.y);});
  for(const type of ['pointerup','pointercancel'])$('paneDivider').addEventListener(type,()=>resizeStart=null);
  $('paneDivider').addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();resizeSchematic($('schematicStage').getBoundingClientRect().height+(e.key==='ArrowUp'?-20:20));}});
  function download(content,mime,name){const url=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
  $('saveProject').addEventListener('click',()=>window.circuitEditor?.active||!window.GuidedSessions?window.ProjectPanel.show():window.GuidedSessions.save());
  $('openProject').addEventListener('click',()=>$('projectFile').click());
  $('projectFile').addEventListener('change',async()=>{const file=$('projectFile').files[0];if(!file)return;try{if(file.size>window.LocalProjects.MAX_BYTES)throw new Error('Il progetto supera il limite di 2,5 MB.');window.ProjectPanel.importText(await file.text());}catch(error){toast(error.message,true);}finally{$('projectFile').value='';}});
  $('guidedCancel').addEventListener('click',()=>calculating?tasks.cancel():window.LabWorkflow.execute());
  $('exportCSV').addEventListener('click',()=>{if(!applyFields()||calculating)return;download(guidedCSV(),'text/csv;charset=utf-8',window.GuidedTrials.stem(project,M.CATALOG)+'-'+project.analysis+'.csv');toast('Download CSV richiesto al browser · unità SI.');});

  $('projectName').addEventListener('change',()=>{if(window.circuitEditor?.active)return;project.name=$('projectName').value.trim()||'Il mio laboratorio';persist();});
  $('helpButton').addEventListener('click',()=>window.circuitEditor?.active?window.circuitEditor.showHelp():$('helpDialog').showModal());for(const id of ['closeHelp','helpDone'])$(id).addEventListener('click',()=>$('helpDialog').close());
  $('openHalfAdderLesson').addEventListener('click',()=>$('halfAdderLesson').showModal());
  $('closeHalfAdderLesson').addEventListener('click',()=>$('halfAdderLesson').close());
  function loadProject(text){const next=M.parse(text);projectEpoch++;if(window.circuitEditor?.active)window.circuitEditor.back();project=next;selected=null;panel='components';$('projectName').value=project.name;renderNavigation();renderInspector();fitDiagram();calculate();persist(true);toast('Progetto guidato aperto sul dispositivo.');}
  function editBreadboard(updates){
    if(!applyFields())return false;
    try{const p=copy(params()),allowed=/^(R|C|R1|Rf|R3|R4|C1|positive|negative|rail|opamp|drive|Rin|Rfpre|Cfpre|Rsh1|Rsh2|Csh1|Csh2|Rpz|Ri|Rgain|Rbias|RD|RL|C2|gateR|gateBias|drainBias|VDD|slew|rout|ilimit|a0|gbw|headroom|wave[12]\.(kind|vpp|frequency|offset|phase|duty|level|low|width|period|delay|rise|fall))$/;
      for(const[path,value]of Object.entries(updates)){if(!allowed.test(path))throw Error('Parametro non modificabile dalla breadboard.');set(p,path,value);}
      const next=M.normalizeTime(p),errors=M.validate(next);if(Object.keys(errors).length)throw Error(Object.values(errors)[0]);if(M.real(next))M.network(next);
      project.circuits[current().type]=next;renderInspector();calculate();persist();return true;
    }catch(error){toast(error.message,true);throw error;}
  }
  function applyPreampSheet({vin,offset=0,period,width,count,linearity=false}){
    if(params().type!=='preamp')throw Error('La prova 1.3 richiede il preamplificatore della terza giornata.');
    if(!applyFields())return false;
    if(window.BenchModel.real(params()))throw Error('Per applicare Vin misurata direttamente alla sorgente scegli prima il montaggio ideale: con le impedenze degli strumenti attive Vin e tensione del generatore sono diverse.');
    const p=copy(params());window.PreampSheetModel.calculate({vin,offset,frequency:1/period,width,mode:'width',rin:p.Rin,rf:p.Rfpre,cf:p.Cfpre});
    if(![8,9].includes(count))throw Error('Scegli 8 o 9 misure.');
    if(linearity&&window.PreampSheetModel.plan({vin,frequency:1/period,rin:p.Rin,rf:p.Rfpre,cf:p.Cfpre},count).some(row=>!row.available))throw Error('Per la scansione completa 2–10 µs imposta 500 Hz.');
    Object.assign(p.wave1,{kind:'pulse',level:offset-vin,low:offset,width,period,rise:0,fall:0,delay:offset===0?20e-6:Math.max(20e-6,20*p.Rfpre*p.Cfpre)});Object.assign(p,{chargeMin:2e-6,chargeMax:10e-6,chargePoints:count,autoTime:true});
    const next=M.normalizeTime(p),errors=M.validate(next);if(Object.keys(errors).length)throw Error(Object.values(errors)[0]);
    project.circuits.preamp=next;project.analysis=linearity?'charge':'time';window.GuidedTrials.select(project,'linearity',M.CATALOG);panel='analysis';quantity='voltage';renderNavigation();renderInspector();calculate();persist();return true;
  }
  function saveCommonSourceDesign(entry,apply){
    if(params().type!=='common-source'||window.circuitEditor?.active)throw Error('Apri l’esperienza Common Source.');
    if(!applyFields())return false;
    const currentParams=params(),next=copy(project),study=copy(project.extraStudy||{version:1,records:{}});
    study.records['common-source']=entry;
    next.extraStudy=study;
    if(apply){
      const values=Object.fromEntries(S.extra.sourceResistors.map(key=>[key,apply==='measured'?(entry.measured[key]??entry.nominal[key]):entry.nominal[key]]));
      next.circuits['common-source']={...currentParams,...values};
      M.network(next.circuits['common-source']);
    }
    project=M.parse(M.serialize(next));
    if(apply){renderInspector();calculate();}
    persist();
    return true;
  }
  function breadboardColors(enabled){Object.assign(colors,enabled?{vin:'#16804d',vin2:'#9552cc',out:'#e36c16',source:'#6b7a8c'}:{vin:'#16804d',vin2:'#9552cc',out:'#e36c16',source:'#b88bce'});if(calculationReady&&!calculating){plot.updateSeries(series());renderLegend();}}
  function updateStudies(update){
    const checked=M.parse(M.serialize({...project,...update}));
    const packagingChanged=checked.assemblyStudy?.sectionsPerChip!==project.assemblyStudy?.sectionsPerChip;
    const truthKey=project.experiment+':livelli';
    const truthChanged=Object.hasOwn(update,'comparisonStudy')&&
      JSON.stringify(checked.comparisonStudy?.capture?.[truthKey])!==JSON.stringify(project.comparisonStudy?.capture?.[truthKey]);
    const circuitChanged=Object.hasOwn(update,'circuits')&&JSON.stringify(checked.circuits[current().type])!==JSON.stringify(params());
    for(const key of Object.keys(update))project[key]=copy(checked[key]);
    if(circuitChanged){renderInspector();calculate();}
    else {if(packagingChanged)drawDiagram();if(update.comparisonStudy)showMeasuredValues();}
    if(truthChanged&&params().type!=='half-adder'&&lastSimulationResult?.values?.truth)
      $('guidedTruthTable').innerHTML=truthTable(params(),lastSimulationResult.values.truth);
    persist();
  }
  window.GuidedLab={selectExperience:activate,schematicForExport,refreshSchematic:()=>drawDiagram(),saveCommonSourceDesign,applyPreampSheet,measurementDrawing,withSchematicDrawing,projectEpoch:()=>projectEpoch,selectedComponent:()=>selected,captureReading:()=>calculationReady&&!calculating&&valid?{config:copy(plot.config),index:plot.data.indexOf(plot.cursor)}:null,revealErrors:()=>setInspector(true),calculationState:()=>({valid,calculating,ready:calculationReady,analysis:project.analysis,error:studentCalculationError}),inspectSample:index=>{if(!calculationReady||calculating||!valid)return false;if(project.analysis==='time')holdReading();return plot.inspectSample(index);},centerSelected:()=>{if(!selected)return false;const id=networkDiagram(params())&&params().type==='rc'?({R:'R1',C:'C1'}[selected]||selected):selected;return activeDiagram().center(id);},selectComponent,run:()=>{if(!applyFields())return false;calculate();return true;},resultDiagnostics:()=>lastSimulationResult?copy({diagnostics:lastSimulationResult.diagnostics,warnings:lastSimulationResult.warnings,assumptions:lastSimulationResult.assumptions}):null,applyBreadboardPreset:applyPreset,editBreadboard,breadboardColors,setWorkspaceView,showInspector:setInspector,showTrials,focusPanel:next=>{if(!applyFields())return false;setInspector(true);panel=next;renderInspector();return true;},outputPlot:()=>plot,plotSnapshot:()=>calculationReady&&!calculating?copy(plot.config):null,setBench:(config,reference)=>{if(S.isCharacteristic(project.analysis)||!applyFields())return false;try{const p=copy(params());p.bench=window.BenchModel.config(config);p.benchReference=reference||p.benchReference||'input';p.instrument='ideal';const candidate=M.normalizeTime(p),errors=M.validate(candidate);if(Object.keys(errors).length)throw Error(Object.values(errors)[0]);if(M.real(candidate))M.network(candidate);project.circuits[p.type]=candidate;selected=null;renderInspector();calculate();persist();requestAnimationFrame(fitDiagram);return true;}catch(e){toast(e.message,true);return false;}},sessionState:()=>sessionState(true),document:()=>copy(project),startSession:name=>{if(!applyFields())return false;project.name=String(name).trim().slice(0,80)||'Nuova sessione';project.session=null;project.guidedTrials={};ensureSession();$('projectName').value=project.name;renderInspector();persist();return true;},updateStudies,updateCapture,captureLinks,setOpampStudy:s=>{project.opampStudy=copy(s);persist();},exportCircuit:()=>{if(!applyFields())return null;return M.circuit(project);},parameters:()=>copy(params()),getACStudy:()=>project.acStudy,setACStudy:s=>{project.acStudy=copy(s);persist();},getRCStudy:()=>project.rcStudy,setRCStudy:s=>{project.rcStudy=copy(s);persist();},storageState:()=>storageState,hasPrevious:()=>Boolean(store.previous()),snapshot:()=>{if(!applyFields())return null;project.name=$('projectName').value.trim()||'Il mio laboratorio';persist();return M.serialize(project);},load:loadProject,recoverPrevious:()=>{const old=store.previous();if(!old)return false;loadProject(M.serialize(old));return true;},suspend:()=>{stopPlayback();const ok=applyFields();if(ok){tasks.cancel();calculationRevision++;calculating=false;$('guidedCancel').hidden=true;}return ok;},resume:()=>{$('appLayout').hidden=false;$('projectName').value=project.name;$('saveProject').disabled=!valid;updateSaveStatus();if(!calculationReady)calculate();else requestAnimationFrame(()=>plot.draw());document.dispatchEvent(new Event('circuit-lab-mode'));}};
  const loaded=store.read();if(loaded.doc){project=loaded.doc;storageState.ok=true;}else if(!loaded.error)try{const old=localStorage.getItem('rc-studio-project-v1');if(old)project=M.parse(old);}catch{}
  if(loaded.recovered||loaded.error)setTimeout(()=>toast(loaded.recovered?'Recuperata la copia precedente del laboratorio: la più recente non era leggibile.':loaded.error,true),200);
  ensureSession();$('projectName').value=project.name;renderNavigation();renderInspector();calculate();persist();
  const narrowViewport=window.matchMedia('(max-width:760px)');
  const floatingInspector=window.matchMedia('(max-width:1000px)');
  loadView();
  if(floatingInspector.matches)setInspector(false);
  narrowViewport.addEventListener('change',loadView);
  floatingInspector.addEventListener('change',event=>{
    if(event.matches&&!$('inspector').contains(document.activeElement))setInspector(false);
  });
})();
