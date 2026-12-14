/* Guided entry for experimental observations. Complete curves use ComparisonData. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./comparison-data'),require('./rc-analysis'),require('./metrology'),require('./measurements'),require('./comparison-fits'));
 else root.LabCaptureModel=factory(root.ComparisonData,root.RCAnalysis,root.Metrology,root.LabMeasurements,root.ComparisonFits);
})(globalThis,function(D,RC,Metrology,Measures,Fits){
 'use strict';
 const quantityUnits={
  V:['V','mV','µV'],Vpp:['Vpp','mVpp'],A:['A','mA','µA'],
  'Ω':['Ω','kΩ','MΩ'],F:['F','µF','nF','pF'],s:['s','ms','µs','ns'],Hz:['Hz','kHz','MHz']
 };
 const field=(label,unit,initial=unit)=>({label,units:quantityUnits[unit]||[unit],initial});
 const r=(name,unit='kΩ')=>field(name,'Ω',unit),c=(name,unit='nF')=>field(name,'F',unit);
 const v=(name,unit='V')=>field(name,'V',unit),pp=name=>({...field(name,'Vpp'),scope:'voltage'});
 const t=(name,unit='µs')=>field(name,'s',unit),f=(name,unit='Hz')=>field(name,'Hz',unit);
 const i=(name,unit='µA')=>field(name,'A',unit);
 const supply=[v('Alimentazione V+'),v('Alimentazione V−')];
 const amp=[...supply,r('R₁'),r('Rf')];
 const pre=[...supply,r('Rin'),r('Rf pre'),c('Cf pre','pF'),c('Capacità dei cavi','pF'),v('Ingresso impulso'),f('Frequenza'),t('Durata impulso')];
 const sh=[...supply,r('Rsh1'),r('Rsh2'),c('Csh1','pF'),c('Csh2','pF'),c('Capacità dei cavi','pF')];
 const shape=[v('Picco Vsh','mV'),t('Tempo al picco'),v('Undershoot','mV'),v('Vsh a 10 τ','mV')];
 const final=[r('Ri'),r('Rgain'),r('Rbias'),t('Durata impulso'),v('Ingresso impulso'),v('OUT al picco'),v('Bias di uscita')];
 const bank=(id,name,fields)=>({id,name,fields});
 const setup=fields=>bank('banco','Componenti e misure al banco',fields);
 const series=(id,name,kind,x,y,xUnit,yUnit,more={})=>({id,name,kind,x,y,xUnit,yUnit,...more});
 const time=(id,name,y='OUT')=>series(id,name,'time','Tempo',y,'ms','V');
 const bode=(xUnit='Hz',id='bode',name='Risposta in frequenza')=>series(id,name,'bode','Frequenza','Guadagno',xUnit,'dB',
  {inputs:['Vpp IN comune (Vpp)']});
 const vtc=(id='vtc',name='Caratteristica ingresso–uscita')=>series(id,name,'vtc','Ingresso','Uscita','Vpp','Vpp');
 const charge=()=>series('charge','Linearità in carica','charge','Carica iniettata','Picco','pC','V',
  {inputs:['Rin (kΩ)','Ampiezza impulso misurata (V)'],aux:['Durata T (µs)','Frequenza (Hz)'],
   hint:'Registra T e il picco. Se Rin e l’ampiezza sono disponibili, Circuit Lab calcola Q. Se inserisci una baseline, il picco di quella riga è il massimo assoluto.'});
 const band=()=>bank('taglio','Misura diretta della frequenza di taglio',[pp('Vpp ingresso'),pp('Vpp uscita al taglio'),f('Frequenza di taglio')]);
 const rectifier=[r('R₁'),pp('Ingresso'),f('Frequenza'),v('Vout DC'),v('Ripple picco-picco','mV')];
 const outputRipple=(id,name,loaded)=>bank(id,name,[f('Frequenza'),...(loaded?[r('Carico RL')]:[]),v('Vout DC'),v('Ripple picco-picco','mV')]);
 const interval=(name,unit='µs')=>({...t(name,unit),scope:'interval'});
 const rcPoint=(id,name)=>bank(id,name,[pp('Vpp ingresso'),pp('Vpp uscita'),interval('τ al cursore (1/e)','ms')]);
 const logicTrace=(id,name,reference)=>({...time(id,name,id==='ingressi'?'IN2':'OUT'),aux:[reference+' (V)'],reference});
 const logic=(two,{resistive=false,staticInputs=false}={})=>[
  setup([v('VDD'),...(staticInputs?[v('A impostato · alto'),v('B impostato · alto')]:
   two?[pp('Ingresso A'),f('Frequenza A'),pp('Ingresso B'),f('Frequenza B')]:[pp('Ingresso'),f('Frequenza')]),...(resistive?[r('RD')]:[])]),
  {...bank('livelli','Tabella di verità', (two?['00','01','10','11']:['0','1']).map(state=>v('OUT · '+state))),logicInputs:staticInputs},
  ...(staticInputs?[{...time('tempo','Segnale logico nel tempo'),legacy:true}]:two?[logicTrace('ingressi','Tracce · IN1 e IN2','IN1'),logicTrace('tempo','Tracce · IN1 e OUT','IN1')]:
   [logicTrace('tempo','Tracce · IN e OUT','IN')])
 ];
 const capture={
  rc:[setup([r('Resistenza'),c('Condensatore'),pp('Ingresso')]),rcPoint('punti-bnc','Letture al cursore · BNC'),
   {...time('bnc','Scarica di C · cavo BNC'),benchMode:'direct'},rcPoint('punti-sonda','Letture al cursore · sonda ×10'),
   {...time('sonda','Scarica di C · sonda'),benchMode:'probe'},bode(),band()],
  inverting:[setup([...amp,pp('Ingresso misurato · prova a 1 Vpp'),pp('Uscita a 1 Vpp'),pp('Uscita a 10 Vpp'),pp('Ingresso misurato · prova a 10 Vpp')]),
   time('tempo','Verifica · 1 Vpp'),time('saturazione','Saturazione · 10 Vpp'),{...vtc(),legacy:true},{...bode(),legacy:true},{...band(),legacy:true}],
  bandwidth:[setup(amp),vtc(),bode(),band()],
  derivative:[setup([...amp,c('C₁'),pp('Ingresso')]),time('tempo','Risposta alla triangolare'),bode('kHz'),band()],
  difference:[setup([...amp,r('R₃'),r('R₄')]),{...vtc('a1','Ingresso invertente · A₁'),drive:'v1'},
   {...vtc('a2','Ingresso non invertente · A₂'),drive:'v2'},{...vtc('comune','Modo comune · A꜀'),drive:'common'},time('tempo','Segnali nel tempo')],
  preamp:[{...setup(pre),name:'1.1 · Generatore e componenti'},bank('impulso','1.2 · Risposta all’impulso',[v('Baseline'),{...v('Picco PRE rispetto alla baseline'),scope:'voltage'},interval('Costante di scarica al cursore')]),
   time('tempo','1.2 · Transitorio PRE'),{...charge(),name:'1.3 · Linearità in carica'},{...bode('kHz'),name:'1.4 · Risposta in frequenza'},band()],
  shaper:[{...setup([...sh,v('Ingresso gradino'),...shape]),name:'2.1 · Shaper base'},time('tempo','2.1 · Risposta al gradino'),
   {...bode('kHz'),name:'2.2 · Risposta in frequenza'},
   {...band(),name:'2.2 · Frequenza caratteristica',fields:[...band().fields.slice(0,1),pp('Vpp uscita'),f('Frequenza caratteristica')]}],
  'shaper-buffer':[setup(sh),bank('picchi','Picco con e senza buffer',[v('Picco con buffer','mV'),t('Tempo con buffer'),v('Picco senza buffer','mV'),t('Tempo senza buffer')]),
   time('buffer','Uscita con buffer'),time('senza','Uscita senza buffer'),bode('kHz','bode','Risposta in frequenza · con buffer'),
   bode('kHz','bode-senza','Risposta in frequenza · senza buffer')],
  'preamp-shaper':[setup([...sh,v('Picco PRE'),...shape]),time('tempo','Uscita SHAPER · undershoot'),bode('kHz')],
  'pz-shaper':[{...setup([...sh,r('Rpz montata','MΩ'),v('Picco PRE'),...shape,r('Rpz calcolata','MΩ')]),name:'2.3 · Compensazione polo-zero'},
   time('comp','2.3 · Shaper compensato'),time('senza','2.3 · Shaper senza compensazione'),
   bank('rapido','2.4 · Shaping rapido',[r('Rsh1′'),r('Rsh2′'),...shape]),time('tempo-rapido','2.4 · Traccia shaping rapido'),{...bode('kHz'),legacy:true}],
  noninverting:[{...setup([...final,v('Picco SHAPER','mV'),field('Guadagno richiesto','V/V'),field('Guadagno misurato','V/V')]),name:'3.1 · Stadio finale con bias'},
   bank('senza-bias','3.1 · Senza bias',[r('Ri'),r('Rf'),v('Picco SHAPER','mV'),v('OUT al picco'),field('Guadagno misurato','V/V')]),
   time('tempo','3.1 · Traccia con bias'),time('traccia-senza','3.1 · Traccia senza bias'),
   {...vtc(),legacy:true},{...bode('kHz'),legacy:true},{...band(),legacy:true}],
  'detector-chain':[setup([...final,v('Picco PRE'),v('Picco SHAPER','mV')]),time('tempo','Risposta della catena'),
   {...charge(),name:'3.2 · Linearità della catena'},{...bode('kHz'),name:'3.3 · Risposta in frequenza'},
   {...band(),name:'3.3 · Banda misurata',fields:[...band().fields.slice(0,2),f('Banda misurata')]}],
  'diode-iv':[setup([r('R₁','Ω'),r('R₂'),r('R₃'),r('R₄','MΩ')]),series('iv','Caratteristica del diodo','diodeIV','Vᴅ','Iᴅ','mV','µA',
   {aux:['R usata (Ω)','Portata R']})],
  'half-wave':[setup([...rectifier,v('Tensione di soglia'),pp('Uscita in AC'),v('Vin DC')]),time('tempo','Raddrizzamento a semionda')],
  'half-wave-rc':[{...setup([...rectifier,c('Condensatore','µF'),r('Carico RL')]),legacy:true},setupFilter(),
   outputRipple('no-load','Senza carico esterno',false),outputRipple('load','Con carico RL',true),outputRipple('fast','Con carico RL · 1 kHz',true),
   time('tempo','Traccia senza carico esterno'),time('carico','Traccia con carico RL'),time('tempo-fast','Traccia con carico RL · 1 kHz')],
  'mos-iv':[setup([r('Resistenza al gate','MΩ'),v('VGS al generatore'),v('VGS al dispositivo'),v('VDS a riposo'),i('ID a riposo')]),
   series('out1','3.2 · Iᴅ – Vᴅₛ al punto Q','mosOutput','Vᴅₛ','Iᴅ','V','µA',{inputs:['VGS fisso (V)']}),
   series('transfer','3.3 · Iᴅ – Vɢₛ in saturazione','mosTransfer','Vɢₛ','Iᴅ','V','µA',{inputs:['VDS fisso (V)']}),
   ...[2,3].map(n=>series('out'+n,'Iᴅ – Vᴅₛ · polarizzazione '+n+' (facoltativa)','mosOutput','Vᴅₛ','Iᴅ','V','µA',{inputs:['VGS fisso (V)']}))],
  'mos-amplifier':[setup([r('RD'),v('VDD'),v('VGS a riposo'),v('VDS a riposo'),i('ID a riposo'),f('Frequenza del segnale','kHz'),c('C₁'),c('C₂')]),
   vtc(),time('tempo','Traccia in zona lineare'),time('distorta','Traccia con distorsione'),{...bode('kHz'),legacy:true}],
  'nmos-inverter':logic(false,{resistive:true}),'nmos-nor':logic(true,{resistive:true}),'nmos-nand':logic(true,{resistive:true}),'cmos-inverter':logic(false),
  'cmos-nor':logic(true,{staticInputs:true}),'cmos-nand':logic(true,{staticInputs:true}),
  'precision-rectifier':[setup([r('R1a'),r('R1b'),r('R1c'),r('R1d'),r('R2'),pp('Ingresso'),f('Frequenza','kHz')]),
   ...['positiva','negativa'].map(sign=>bank(sign,'Misure · semionda '+sign,[v('V₁'),v('OUT'),v('V₂'),v('Vₒ′')])),
   time('out','Transitorio · OUT'),{...time('v2','Transitorio · V₂','V₂'),target:'v2'},{...time('aux','Transitorio · Vₒ′','Vₒ′'),target:'aux'}],
  'bridge-rectifier':[setup(rectifier),{...time('canali','Due canali · A e B','Vᴮ'),pair:true},time('differenza','Differenza Vᴮ − Vᴬ','Vᴮ − Vᴬ')],
  'common-source':[setup([r('RD'),r('RS'),r('R₁'),r('R₂'),v('VDD'),v('Vgate'),v('Vdrain'),v('Vsource'),i('ID'),c('C₁'),c('C₂'),c('C₃','µF')]),
   bank('bypass','Guadagno a metà banda',[f('Frequenza','kHz'),pp('Vin · con bypass'),pp('Vout · con bypass'),pp('Vin · senza bypass'),pp('Vout · senza bypass')]),
   bank('rin','Resistenza di ingresso',[r('Ri in serie'),pp('Ingresso senza Ri'),pp('Ingresso con Ri')]),
   bank('rout','Resistenza di uscita',[r('RLOAD'),pp('Uscita senza carico'),pp('Uscita con carico')]),
   time('tempo','Guadagno e inversione'),{...vtc(),legacy:true},{...bode('kHz'),legacy:true}],
  'half-adder':[setup([v('VDD'),r('RPU'),r('RPD'),r('RSpd')]),bank('livelli','Tabella di verità · somma e riporto',
   ['00','01','10','11'].flatMap(state=>[v('Somma S · '+state),v('Riporto C · '+state)])),time('tempo','Somma S nel tempo')]
 };
 function setupFilter(){return bank('montaggio','Componenti e ingresso',[r('R₁'),c('Condensatore','µF'),pp('Ingresso')]);}
 const sections=id=>capture[id]||[];
 const slot=(id,section)=>id+':'+section.id;
 const base=(id,section)=>id+':'+section.kind+(section.target?':'+section.target:'');
 const recordId=(id,section)=>base(id,section)+':run-logbook-'+section.id;
 const isCapture=id=>/:run-logbook-[a-z0-9-]+$/.test(id);
 const cleanRows=rows=>rows.filter(row=>row.some(value=>value.trim()));
 function number(value){
  const text=value.trim().replace(/^[−–]/u,'-');
  return RC.number(text,text.includes(',')?',':'.');
 }
 function columns(section,mode){
  if(section.fields)return section.fields;
  const x={label:section.x,initial:section.xUnit,units:D.xUnits(section.kind)};
  const y={label:section.y,initial:section.yUnit,units:D.yUnits(section.kind)};
  const sigma={label:'σ '+(section.pair?'di Vᴮ − Vᴬ':section.kind==='bode'?'modulo':'misura'),axis:'y',optional:true,detail:'sigma'};
  if(section.kind==='bode'){
   const phase=[{label:'Fase',initial:'°',units:['°'],optional:true,detail:'phase'},{label:'σ fase',initial:'°',units:['°'],optional:true,detail:'phaseSigma'}];
   return mode==='gain'?[x,y,sigma,...phase]:[
    x,pp('Vpp IN'),pp('Vpp OUT'),{label:'σ modulo',initial:'dB',units:['dB'],optional:true,detail:'sigma'},...phase
   ];
  }
  if(section.kind==='charge')return [x,y,{label:'Baseline',axis:'y',optional:true},{...sigma,label:'σ ΔV'}];
  return section.pair?[x,v('CH1 · A'),{...y,label:'CH2 · B'},sigma]:[x,y,sigma];
 }
 const canEstimate=(section,mode)=>['time','vtc','charge',...D.currentKinds].includes(section.kind)||
  section.kind==='bode'&&mode!=='gain';
 function rangeColumns(section,mode){
  const names=section.pair?['Tempo/div','V/div CH2','V/div CH1']:
   section.kind==='time'?['Tempo/div','V/div uscita']:
   section.kind==='charge'?['Fondo scala X','V/div uscita']:
   section.kind==='bode'&&mode!=='gain'||section.kind==='vtc'?['V/div ingresso','V/div uscita']:
   ['Fondo scala X','Fondo scala Y'];
  return names.map(label=>({label,range:true}));
 }
 function auxiliaryColumns(section,mode){
  const first=columns(section,mode).length+rangeColumns(section,mode).length;
  return (section.aux||[]).map((label,i)=>({label,index:first+i}));
 }
 function defaults(section,mode='amplitudes'){
  return {mode,units:columns(section,mode).map(c=>c.initial||''),rows:[],scales:[],showRanges:false,
   defaultRanges:[],inputs:[],uncertainty:'off',includePhase:false,conditions:''};
 }
 function detailsFor(section,state){
  const defs=columns(section,state.mode),entries=defs.map((column,index)=>({column,index}));
  const filled=item=>item&&state.rows.some(row=>row[item.index]?.trim());
  const sigma=entries.find(item=>item.column.detail==='sigma');
  const phase=entries.find(item=>item.column.detail==='phase');
  const phaseSigma=entries.find(item=>item.column.detail==='phaseSigma');
  return {
   uncertainty:state.uncertainty??(filled(sigma)?'manual':'off'),
   includePhase:state.includePhase??Boolean(filled(phase)||filled(phaseSigma)),sigma
  };
 }
 function rangeValue(section,state,row,index){
  const start=columns(section,state.mode).length;
  return row[start+index]?.trim()||state.defaultRanges?.[index]?.trim()||'';
 }
 function scopeReading(text){
  if(!text)return null;
  const match=text.match(/^([+−-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?)\s*(mV|µV|μV|uV|V)?\s*(?:\/\s*div)?$/iu);
  if(!match)throw Error('Indica la scala in V/div, per esempio 200 mV/div.');
  const amount=number(match[1]),unit=(match[2]||'V').toLowerCase();
  if(amount<=0)throw Error('La scala in V/div deve essere positiva.');
  return Metrology.standard(.1*amount*(unit==='mv'?1e-3:unit==='v'?1:1e-6),'rectangular');
 }
 function automaticSigma(section,state,row,{absolute=false}={}){
  if(!canEstimate(section,state.mode))return null;
  if(D.currentKinds.includes(section.kind))return meterSigma(state,row[1],state.units[1],rangeValue(section,state,row,1),'y');
  const out=scopeReading(rangeValue(section,state,row,1));
  if(out===null)return null;
  if(section.kind==='bode'){
   row=prepareRow(section,state,row);
   const input=scopeReading(rangeValue(section,state,row,0));
   if(input===null||!row[1]?.trim()||!row[2]?.trim())return null;
   const vin=number(row[1])*D.Y[state.units[1]],vout=number(row[2])*D.Y[state.units[2]];
   if(!(vin>0&&vout>0))return null;
   const ratio=Metrology.ratio(vin,vout,input,out);
   return 20/Math.LN10*ratio.u/ratio.value;
  }
  if(section.pair){
   const input=scopeReading(rangeValue(section,state,row,2));
   return input===null?null:Math.hypot(input,out)/D.Y[state.units[2]];
  }
  return (absolute?Math.SQRT2*out:out)/D.Y[state.units[1]];
 }
 function prepareRow(section,state,source){
  const row=source.slice();
  const input=state.inputs||[];
  if(section.kind==='bode'&&state.mode!=='gain'&&!row[1]?.trim()&&input[0]?.trim())
   row[1]=String(number(input[0])/D.Y[state.units[1]]);
  if(section.kind==='charge'&&!row[0]?.trim()){
   const duration=row[auxiliaryColumns(section,state.mode)[0]?.index];
   if(duration?.trim()&&input[0]?.trim()&&input[1]?.trim()){
    const resistance=number(input[0]),pulse=number(input[1]),us=number(duration);
    if(resistance>0&&us>0)row[0]=String(Math.abs(pulse)*us*1e-9/resistance/D.X[state.units[0]]);
   }
  }
  return row;
 }
 function hasPoint(section,state,row){
  const count=section.pair||section.kind==='bode'&&state.mode!=='gain'?3:2;
  try{
   const values=Array.from({length:count},(_,i)=>number(row[i]||''));
   return values.every(value=>Number.isFinite(value)&&Math.abs(value)<=1e15)&&
    (section.kind!=='bode'||values[0]>0&&(state.mode==='gain'?state.units[1]==='dB'||values[1]>=0:values[1]>0&&values[2]>0));
  }catch{return false;}
 }
 function toDataset(section,state){
  const rows=cleanRows(state.rows).flatMap(source=>{
   try{const row=prepareRow(section,state,source);return hasPoint(section,state,row)?[row]:[];}catch{return [];}
  });
  const defs=columns(section,state.mode),kind=section.kind,pair=section.pair;
  const amplitudes=kind==='bode'&&state.mode!=='gain',bode=kind==='bode';
  if(!rows.length)return null;
  const {uncertainty,includePhase}=detailsFor(section,state);
  const phaseIndex=defs.findIndex(column=>column.detail==='phase');
  const uses=(column,row)=>!column.detail||(column.detail==='sigma'?uncertainty==='manual':
   includePhase&&(column.detail!=='phaseSigma'||Boolean(row[phaseIndex]?.trim())));
  const absolute=kind==='charge'&&rows.some(row=>optionalNumber(row[2])!==null);
  const scaleColumns=rangeColumns(section,state.mode);
  const ranges=section.aux||scaleColumns.some((_,i)=>rows.some(row=>rangeValue(section,state,row,i)))?scaleColumns:[];
  const aux=auxiliaryColumns(section,state.mode);
  let automaticCount=0;
  const rawRows=rows.map(row=>{
   const values=defs.map((column,j)=>{
    if(column.detail==='sigma'&&uncertainty==='auto'){
     let sigma;
     try{sigma=automaticSigma(section,state,row,{absolute:Boolean(row[2]?.trim())&&kind==='charge'});}catch{sigma=null;}
     if(sigma!==null)automaticCount++;
     return sigma??'';
    }
    const value=uses(column,row)?optionalNumber(row[j]):null;
    return value!==null&&(!(column.detail||'').toLowerCase().includes('sigma')||value>=0)?value:'';
   });
   const rowRanges=ranges.map((_,i)=>rangeValue(section,state,row,i));
   const supplementary=aux.map(({index})=>row[index]?.trim()||'');
   if(amplitudes){
    const [freq,vin,vout,...remaining]=values;
    if(vin<=0||vout<=0)throw Error('Per il guadagno in dB inserisci Vpp IN e Vpp OUT positivi.');
    const ratio=(vout*D.Y[state.units[2]])/(vin*D.Y[state.units[1]]);
    return [freq,20*Math.log10(ratio),...remaining,vin,vout,...rowRanges,...supplementary];
   }
   return [...values,...rowRanges,...supplementary];
  });
  // Preserve entry order in the grid. The analysis parser expects increasing sweep coordinates.
  if(['bode','vtc','diodeIV','mosOutput','mosTransfer'].includes(kind))rawRows.sort((a,b)=>a[0]-b[0]);
  const headers=amplitudes?['Frequenza','Guadagno','σ modulo','Fase','σ fase','Vpp IN','Vpp OUT']:defs.map(c=>c.label);
  const csvCell=value=>/[;"\r\n]/.test(String(value))?'"'+String(value).replaceAll('"','""')+'"':value;
  const raw=[[...headers,...ranges.map(c=>c.label),...aux.map(c=>c.label)],...rawRows].map(row=>row.map(csvCell).join(';')).join('\n');
  const bias=optionalNumber(state.inputs?.[0]);
  const fixed=['mosOutput','mosTransfer'].includes(kind)&&bias>=0&&bias<=20&&bias!==null?bias:undefined;
  const format={kind,xUnit:state.units[0],yUnit:amplitudes?'dB':state.units[pair?2:1],delimiter:';',capture:true,
   ...(section.id==='ingressi'?{captureObservationsOnly:true}:{}),
   ...(section.drive?{captureDrive:section.drive}:{}),...(section.benchMode?{captureBench:section.benchMode}:{}),
   ...(fixed===undefined?{}:{captureBias:fixed}),
   sigmaColumn:uncertainty==='off'?null:pair||kind==='charge'?3:2,
   ...(absolute?{baselineColumn:2}:{}),
   ...(bode&&includePhase?{phaseColumn:3,phaseSigmaColumn:4}:{}),
   ...(section.target?{target:section.target}:{}),...(pair?{yColumn:2,subtractColumn:1,subtractUnit:state.units[1]}:{})};
  if(amplitudes)format.captureAmplitudes=[state.units[1],state.units[2]];
  if(ranges.length)format.captureRanges={start:headers.length,labels:[...ranges.map(c=>c.label),...aux.map(c=>c.label)]};
  if(automaticCount)format.captureUncertainty=D.currentKinds.includes(kind)?'σ da specifica del multimetro · distribuzione rettangolare':
   'σ da V/div · semintervallo ±0,1 div · distribuzione rettangolare'+
   (amplitudes||section.pair||absolute?' · letture indipendenti nella propagazione':'');
  return D.parse(raw,format);
 }
 function optionalNumber(text){
  if(!text?.trim())return null;
  try{return number(text);}catch{return null;}
 }
 function partialTables(doc,id){
  const saved=doc.comparisonStudy?.capture||{};
  return sections(id).filter(section=>section.kind).flatMap(section=>{
   const state=saved[slot(id,section)];
   if(!state)return [];
   const haveRecord=Boolean(doc.comparisonStudy.records[recordId(id,section)]);
   const defs=columns(section,state.mode).map((column,index)=>({...column,index})).filter(column=>!column.detail);
   const extra=auxiliaryColumns(section,state.mode);
   const scales=rangeColumns(section,state.mode).map((column,i)=>({...column,index:columns(section,state.mode).length+i,scale:i}));
   const relevant=[...defs,...extra,...scales.filter(column=>state.showRanges||state.defaultRanges?.[column.scale]?.trim())];
   const rows=cleanRows(state.rows).filter(row=>{
    try{return !haveRecord||!hasPoint(section,state,prepareRow(section,state,row));}catch{return true;}
   }).map(row=>relevant.map(({index,scale})=>{
    const value=scale===undefined?row[index]?.trim():rangeValue(section,state,row,scale);
    if(!value)return null;
    try{return number(value);}catch{return value;}
   }));
   return rows.length?[{title:section.name,head:relevant.map(c=>c.label+(c.units?' ('+state.units[c.index]+')':'')),rows}]:[];
  });
 }
 function photos(doc,id){
  return (doc.comparisonStudy?.photos?.[id]||[]).map(photo=>({...photo,
   title:sections(id).find(section=>section.id===photo.section)?.name||'',
   bytes:Uint8Array.from(atob(photo.data),c=>c.charCodeAt(0))}));
 }
 function suggestedInputs(doc,id,section){
  const saved=doc.comparisonStudy?.capture||{};
  const value=(key,index,unit)=>{
   const state=saved[key],reading=optionalNumber(state?.rows[index]?.[0]);
   return reading===null?'':String(reading*(factors[state.units[index]]||1)/factors[unit]);
  };
  if(section.kind==='charge'){
   const resistance=value('preamp:banco',2,'kΩ'),voltage=value(id==='preamp'?'preamp:banco':'detector-chain:banco',id==='preamp'?6:4,'V');
   return [resistance,voltage];
  }
  if(id==='mos-iv'&&section.id==='out1')return [value('mos-iv:banco',2,'V')];
  return [];
 }
 function timeDivisionSigma(text){
  const match=String(text||'').trim().match(/^([0-9.,]+)\s*(s|ms|[µμu]s|ns)?\s*(?:\/\s*div)?$/u);
  if(!match)return null;
  const amount=optionalNumber(match[1]);
  return amount>0?amount*D.X[(match[2]||'s').replace(/^[μu]/u,'µ')]*.1*Math.sqrt(2/3):null;
 }
 function scalarSigma(field,state,index){
  if(state.uncertainty!=='auto'||optionalNumber(state.rows[index]?.[0])===null)return null;
  const text=state.scales[index];
  if(!field.scope)return meterSigma(state,state.rows[index][0],state.units[index],text,String(index));
  if(field.scope==='interval'){
   const sigma=timeDivisionSigma(text);
   return sigma===null?null:sigma/D.X[state.units[index]];
  }
  try{
   const sigma=scopeReading(text);
   return sigma===null?null:sigma/D.Y[state.units[index]];
  }catch{return null;}
 }
 const factors={...D.X,...D.Y,'Ω':1,'kΩ':1e3,'MΩ':1e6,F:1,'µF':1e-6,nF:1e-9,pF:1e-12};
 const meterFunctions={voltage:['Tensione DC','V'],current:['Corrente DC','A'],resistance:['Resistenza','Ω'],capacitance:['Capacità','F']};
 const meterFunction=unit=>Object.keys(meterFunctions).find(key=>quantityUnits[meterFunctions[key][1]]?.includes(unit));
 function meterQuantity(text,fallback,kind){
  const match=String(text||'').trim().match(/^([+−-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?)\s*(\S+)?$/iu);
  if(!match)return null;
  const unit=(match[2]||fallback).replace(/[μu](?=[AVF]$)/u,'µ').replace(/^(k|M)?(?:ohm|Ω)$/i,(_,prefix)=>(prefix||'')+'Ω');
  const value=optionalNumber(match[1]),si=value*factors[unit];
  return value>0&&Number.isFinite(si)&&meterFunction(unit)===kind?{si,unit}:null;
 }
 function meterTargets(section){
  return section.fields?section.fields.flatMap((f,i)=>!f.scope&&meterFunction(f.initial)?[[String(i),f.label]]:[]):
   D.currentKinds.includes(section.kind)?[['x',section.x],['y',section.y]]:[];
 }
 function meterSigma(state,reading,unit,range,channel){
  const value=optionalNumber(reading),kind=meterFunction(unit);
  if(value===null||!kind)return null;
  const actual=meterQuantity(range,unit,kind),magnitude=Math.abs(value)*factors[unit];
  if(range?.trim()&&!actual||actual&&magnitude>actual.si*(1+1e-12))return null;
  const profiles=(state.meters||[]).flatMap(([model,fn,port,step,pc,dg,target])=>{
   if(!model.trim()||kind!==fn||target&&target!==channel)return [];
   const span=meterQuantity(port,unit,kind),resolution=span&&meterQuantity(step,span.unit,kind);
   const percent=optionalNumber(pc),digits=optionalNumber(dg);
   if(!resolution||resolution.si>span.si||percent===null||percent<0||digits===null||!Number.isInteger(digits)||digits<0||
    magnitude>span.si*(1+1e-12)||actual&&Math.abs(span.si-actual.si)>span.si*1e-10)return [];
   // A generic specification requires the observed range. An assigned reading may use its explicitly recorded profile.
   if(!actual&&target!==channel)return [];
   const bound=(percent/100)*magnitude+digits*resolution.si;
   const standard=bound/Math.sqrt(3)/factors[unit];
   return Number.isFinite(standard)?[{specific:target===channel,value:standard}]:[];
  });
  const specific=profiles.filter(item=>item.specific),matches=specific.length?specific:profiles;
  return matches.length===1?matches[0].value:null;
 }
 function savedRun(doc,id,section){
  const recipe=sections(id).find(s=>s.id===section);
  return recipe&&doc.comparisonStudy?.records?.[recordId(id,recipe)];
 }
 function numericReading(state,index,column=0){
  const value=optionalNumber(state?.rows[index]?.[column]);
  if(value===null)return null;
  const si=value*(column===0?(factors[state.units[index]]||1):1);
  return Number.isFinite(si)?si:null;
 }
 function rcSummary(doc){
  const banks=doc.comparisonStudy?.capture||{},get=(section,i)=>numericReading(banks['rc:'+section],i);
  const resistance=get('banco',0),capacitance=get('banco',1),frequency=get('taglio',2);
  const cursor=(id,i)=>{
   const section=sections('rc').find(s=>s.id===id),state=banks['rc:'+id],value=get(id,i);
   const sigma=state?scalarSigma(section.fields[i],state,i):null;
   return [value===null?null:value*1000,sigma===null?null:sigma*factors[state.units[i]]*1000];
  };
  const fit=id=>{
   try{
    const run=savedRun(doc,'rc',id);
    if(!run)return [null,null];
    const {points,format}=D.parse(run.raw,run.format),options=Fits.savedOptions(run,D.X[format.xUnit]);
    if(options?.kind!=='exponential')return [null,null];
    const fitted=Fits.transient(points,options);
    return [fitted.tau*1000,fitted.uTau==null?null:fitted.uTau*1000];
   }catch{return [null,null];}
  };
  const rows=[
   ['Componenti · RC',resistance>0&&capacitance>0?resistance*capacitance*1000:null,null],
   ['Cavo BNC · cursore',...cursor('punti-bnc',2)],['Cavo BNC · fit',...fit('bnc')],
   ['Sonda ×10 · cursore',...cursor('punti-sonda',2)],['Sonda ×10 · fit',...fit('sonda')],
   ['Frequenza di taglio',frequency>0?1000/(2*Math.PI*frequency):null,null]
  ];
  return {title:'Riepilogo della costante di tempo',head:['Metodo','τ (ms)','σ (ms)'],rows,sigma:[1,2]};
 }
 function qSummary(doc){
  const states=doc.comparisonStudy?.capture||{},reference=states['mos-iv:banco'],current=states['mos-amplifier:banco'];
  const [rd,vdd,vds]=[0,1,3].map(i=>numericReading(current,i));
  const direct=numericReading(current,4);
  const fromResistor=rd>0&&vdd!==null&&vds!==null&&vdd>=vds?(vdd-vds)/rd:null;
  const rows=[['VGS (V)',2,1],['VDS (V)',3,1],['ID (mA)',4,1000]].map(([label,index,factor])=>{
   const ref=numericReading(reference,index),now=index===4?(direct??fromResistor):numericReading(current,index);
   return [label,ref===null?null:ref*factor,now===null?null:now*factor,now===null||ref===null?null:(now-ref)*factor];
  });
  return {title:'Punto Q · confronto tra le due giornate',
   head:['Grandezza','Riferimento · G5','Verifica · G6','Scarto · G6 − G5'],rows,
   note:direct===null&&fromResistor!==null?'ID della verifica calcolata dalla caduta su RD.':''};
 }
 function cmosSummary(doc,id){
  const state=doc.comparisonStudy?.capture?.[id+':livelli'];
  const fields=sections(id).find(section=>section.id==='livelli').fields;
  const ranges=state?.scales.some(value=>value.trim());
  const uncertainty=fields.map((field,i)=>{
   const sigma=state?scalarSigma(field,state,i):null;
   return sigma===null?null:sigma*factors[state.units[i]];
  });
  const hasSigma=uncertainty.some(value=>value!==null);
  const legacy=doc.extraStudy?.records?.[id]?.voltages;
  const rows=['00','01','10','11'].map((bits,index)=>[
   bits,optionalNumber(state?.rows[index]?.[1]),optionalNumber(state?.rows[index]?.[2]),
   state?numericReading(state,index):legacy?.[index]??null,
   ...(hasSigma?[uncertainty[index]]:[]),...(ranges?[state.scales[index]||null]:[])
  ]);
  return {title:'Tabella di verità · letture al banco',
   head:['Stati A B','A impostato (V)','B impostato (V)','Y misurata (V)',...(hasSigma?['σ Y (V)']:[]),...(ranges?['Portata Y']:[])],
   rows,sigma:hasSigma?[3,4]:undefined};
 }
 function reportTables(doc,id){
  const tables=[];
  if(id==='rc')tables.push(rcSummary(doc));
  if(id==='mos-amplifier')tables.push(qSummary(doc));
  if(['cmos-nor','cmos-nand'].includes(id))tables.push(cmosSummary(doc,id));
  const saved=doc.comparisonStudy?.capture||{};
  for(const section of sections(id)){
   const state=saved[slot(id,section)];
   const profiles=(state?.meters||[]).filter(row=>row.some(Boolean));
   if(!profiles.length)continue;
   const targets=new Map(meterTargets(section));
   tables.push({title:'Multimetro · '+section.name,
    head:['Modello','Funzione','Portata','Risoluzione','% lettura','Digit','Lettura'],
    rows:profiles.map(([model,fn,range,step,pc,dg,channel])=>
     [model,meterFunctions[fn]?.[0],range,step,optionalNumber(pc),optionalNumber(dg),targets.get(channel)]),
    note:state.uncertainty==='auto'?'σ da specifica del costruttore, con distribuzione rettangolare.':''});
   if(state.uncertainty==='auto'&&D.currentKinds.includes(section.kind)){
    const rows=cleanRows(state.rows).map(row=>{
     const x=optionalNumber(row[0]),y=optionalNumber(row[1]),
      sx=meterSigma(state,row[0],state.units[0],rangeValue(section,state,row,0),'x'),
      sy=meterSigma(state,row[1],state.units[1],rangeValue(section,state,row,1),'y');
     return [x,sx,y,sy];
    });
    if(rows.some(row=>row[1]!==null||row[3]!==null))tables.push({title:'Incertezze da multimetro · '+section.name,
     head:[section.x+' ('+state.units[0]+')','σ ('+state.units[0]+')',section.y+' ('+state.units[1]+')','σ ('+state.units[1]+')'],
     rows,sigma:[0,1,2,3]});
   }
  }
  return tables.filter(table=>table.rows.some(row=>row.some((cell,i)=>cell!=null&&cell!==''&&(i||table.title.startsWith('Multimetro')))));
 }
 function traceGroups(doc,id){
  const saved=doc.comparisonStudy?.capture||{};
  const groups=[];
  function samples(sectionId){
   const run=savedRun(doc,id,sectionId);
   if(!run)return [];
   const {format,points}=D.parse(run.raw,run.format);
   if(format.kind==='bode'&&format.yUnit==='Ω')return [];
   if(format.kind==='bode'&&format.yUnit==='V/V')return points.flatMap(p=>p.y>0?[{...p,y:20*Math.log10(p.y),sigma:p.sigma>0?20*p.sigma/(Math.LN10*p.y):null}]:[]);
   return points;
  }
  if(id==='shaper-buffer'){
   for(const [kind,title,keys] of [
    ['time','Transitorio · con e senza buffer',['buffer','senza']],
    ['bode','Bode · con e senza buffer',['bode','bode-senza']]
   ]){
    const series=keys.map((key,i)=>({label:i?'Senza buffer':'Con buffer',points:samples(key)}));
    groups.push({kind,title,series,records:keys.flatMap((key,i)=>series[i].points.length?[savedRun(doc,id,key)]:[])});
   }
   const phase=key=>samples(key).flatMap(p=>Number.isFinite(p.phase)?[{x:p.x,y:p.phase,sigma:p.phaseSigma}]:[]);
   groups.push({kind:'phase',title:'Fase · con e senza buffer',series:['bode','bode-senza']
    .map((key,i)=>({label:i?'Senza buffer':'Con buffer',points:phase(key)}))});
  }
  for(const section of sections(id).filter(section=>section.reference)){
   const state=saved[slot(id,section)];
   const raw=savedRun(doc,id,section.id);
   const captureColumn=(column,scale)=>{
    return state.rows.flatMap(row=>{
     const x=optionalNumber(row[0]),y=optionalNumber(row[column]);
     if(x===null||y===null)return [];
     let sigma=null;
     if(column===1){
      try{
       sigma=state.uncertainty==='auto'?automaticSigma(section,state,row):
        state.uncertainty==='manual'?optionalNumber(row[2]):null;
      }catch{ /* A missing scope scale leaves sigma blank. */ }
     }
     return [{x:x*D.X[state.units[0]],y:y*scale,...(sigma>=0&&sigma!==null?{sigma:sigma*scale}:{})}];
    });
   };
   const reference=state?captureColumn(auxiliaryColumns(section,state.mode)[0].index,1):[];
   const primary=state?captureColumn(1,D.Y[state.units[1]]):samples(section.id);
   if(!state&&raw){
    const meta=raw.format.captureRanges,index=meta?.labels.findIndex(label=>label===section.reference+' (V)');
    if(index>=0)for(const row of D.csvRows(raw.raw,';').rows.slice(1)){
     const x=optionalNumber(row[0]),y=optionalNumber(row[meta.start+index]);
     if(x!==null&&y!==null)reference.push({x:x*D.X[raw.format.xUnit],y});
    }
   }
   groups.push({kind:'time',title:section.name,records:raw?[raw]:[],series:[
    {label:section.reference,points:reference},{label:section.y,points:primary}
   ]});
  }
  return groups.flatMap(group=>{
   const series=group.series.map((trace,index)=>({...trace,index})).filter(trace=>trace.points.length);
   if(!series.length)return [];
   const logX=group.kind!=='time',xUnit=logX?'Hz':'ms',yUnit=group.kind==='phase'?'°':logX?'dB':'V';
   return [{...group,series,logX,xUnit,yUnit,xLabel:logX?'Frequenza':'Tempo',
    yLabel:group.kind==='phase'?'Fase':logX?'Guadagno':'Tensione',xFactor:logX?1:1e-3}];
  });
 }
 function results(doc,id){
  const study=doc.comparisonStudy;
  const saved=study?.capture||{},rows=[];
  const get=(section,i,experience=id)=>{
   const data=saved[experience+':'+section],value=optionalNumber(data?.rows[i]?.[0]);
   return value===null?NaN:value*(factors[data.units[i]]||1);
  };
  const add=(name,value,unit)=>{if(Number.isFinite(value))rows.push([name,value,unit]);};
  function curve(section){
   const def=sections(id).find(s=>s.id===section),record=def&&study?.records?.[recordId(id,def)];
   if(!record)return null;
   const {format,points}=D.parse(record.raw,record.format);
   const f=record.presentation?.fields||{},x=D.X[format.xUnit];
   const min=optionalNumber(f['data-cmp-fit-min']),max=optionalNumber(f['data-cmp-fit-max']);
   return {format,points:points.filter(p=>(min===null||p.x>=min*x)&&(max===null||p.x<=max*x))};
  }
  function slope(section){
   try{return Measures.linearFit(curve(section)?.points||[]).slope;}catch{return NaN;}
  }
  const range=(section,x)=>{
   const series=curve(section);
   return [series?.points.findLast(p=>p.x<x),series?.points.find(p=>p.x>x)];
  };
  if(id==='difference'){
   const a1=-Math.abs(slope('a1')),a2=Math.abs(slope('a2')),ac=Math.abs(slope('comune')),ad=(a2-a1)/2;
   add('A₁ · stima dal fit',a1,'V/V');add('A₂ · stima dal fit',a2,'V/V');
   add('Aᴅ · stima dal fit',ad,'V/V');add('|A꜀| · stima dal fit',ac,'V/V');
   if(ad>0&&ac>0)add('CMRR · stima dal fit',20*Math.log10(ad/ac),'dB');
  }
  if(id==='mos-iv'){
   const [before,after]=range('out1',get('banco',3));
   const lambda=before&&after?(after.y-before.y)/(before.y*after.x-after.y*before.x):NaN;
   add('λ · dai punti attorno a Q',lambda,'1/V');
   const [low,high]=range('transfer',get('banco',2));
   if(low?.y>0&&high?.y>low.y){
    const ratio=Math.sqrt(high.y/low.y),threshold=(ratio*low.x-high.x)/(ratio-1);
    add('Vₜₙ · dai punti attorno a Q',threshold,'V');
    const bias=curve('transfer')?.format.captureBias;
    if(bias!==undefined&&1+lambda*bias>0)add('kₙ · dai punti attorno a Q',2000*low.y/((low.x-threshold)**2*(1+lambda*bias)),'mA/V²');
   }
  }
  if(id==='nmos-inverter'||id==='mos-amplifier'){
   const inverter=id==='nmos-inverter',resistance=get('banco',inverter?3:0);
   const output=inverter?get('livelli',1):get('banco',3),vdd=get('banco',inverter?0:1);
   const current=(vdd-output)/resistance;
   if(resistance>0&&current>=0){
    add('Iᴅ · da caduta su RD',current*1000,'mA');
    if(inverter&&current>0&&output>=0)add('Rₒₙ · stima sperimentale',output/current,'Ω');
   }
  }
  if(id==='common-source'){
   const rin=get('rin',0),vi=get('rin',1),viLoaded=get('rin',2);
   const load=get('rout',0),vo=get('rout',1),voLoaded=get('rout',2);
   if(rin>0&&vi>viLoaded&&viLoaded>0)add('R IN · stima',rin*viLoaded/(vi-viLoaded)/1000,'kΩ');
   if(load>0&&vo>voLoaded&&voLoaded>0)add('R OUT · stima',load*(vo/voLoaded-1)/1000,'kΩ');
   for(const [label,index] of [['Con bypass',1],['Senza bypass',3]]){
    const input=get('bypass',index),output=get('bypass',index+1);
    if(input>0&&output>=0)add(label+' · |Aᵥ|',output/input,'V/V');
   }
  }
  return rows;
 }
 function truthVoltages(doc,id){
  const state=doc.comparisonStudy?.capture?.[id+':livelli'];
  if(!state||!sections(id).some(s=>s.id==='livelli')||id==='half-adder')return null;
  const count=['nmos-inverter','cmos-inverter'].includes(id)?2:4;
  return Array.from({length:count},(_,index)=>{
   const cell=state.rows[index]?.[0];
   if(!cell?.trim())return null;
   try{
    const value=number(cell)*D.Y[state.units[index]];
    return Number.isFinite(value)&&Math.abs(value)<=1000?value:null;
   }catch{return null;}
  });
 }
 function bankRows(doc,id){
  const saved=doc.comparisonStudy?.capture||{};
  return sections(id).filter(section=>section.fields&&!section.logicInputs).flatMap(section=>{
   const state=saved[slot(id,section)];
   if(!state)return [];
   const readings=section.fields.flatMap((field,index)=>{
    const value=state.rows[index]?.[0];
    if(!value?.trim())return [];
    try{
     const label=section.id==='banco'||['tempo','livelli'].includes(section.id)?field.label:section.name+' · '+field.label;
     const reading=[label,number(value),state.units[index],state.scales[index]||''];
     const sigma=scalarSigma(field,state,index);
     return [sigma===null?reading:[...reading,sigma]];
    }
    catch{return [];}
   });
   if(state.conditions?.trim())readings.push([section.name+' · Strumento e condizioni',state.conditions.trim(),'']);
   return readings;
  }).concat(results(doc,id));
 }
 function clipboardLogbook(section,mode,text){
  if(!section.kind||section.pair||!text.includes('\t'))return null;
  const [header,...rows]=D.csvRows(text,'\t').rows;
  if(!header||!rows.length)return null;
  const names=header.map(s=>s.trim().toLowerCase().replace(/[_\s]/g,'').replace(/µ/g,'u'));
  const find=re=>names.findIndex(value=>re.test(value));
  const scale=name=>/v\/div|fondoscala|t\/div/.test(name||'');
  let relevant;
  switch(section.kind){
   case 'bode':
    if(mode==='gain')return null;
    relevant=[find(/^(f$|f[([]|frequenz)/),find(/^(vppin|vinpp)/),find(/^(vppout|voutpp)/)];
    break;
   case 'vtc':
    relevant=[find(/^(vin|ingresso)/),find(/^(vout|uscita)/)];
    break;
   case 'diodeIV':
    relevant=[find(/^vd([([]|$)/),find(/^id([([]|$)/)];
    break;
   case 'mosOutput':
    relevant=[find(/^vds/),find(/^id/)];
    break;
   case 'mosTransfer':
    relevant=[find(/^vgs/),find(/^id/)];
    break;
   case 'time':
    if(!names.some(name=>/^ln\(/.test(name)))return null;
    relevant=[find(/^t([([]|$)/),find(/^v([([]|$)/)];
    break;
   default:return null;
  }
  if(section.kind==='bode'&&relevant[1]<0&&relevant[2]<0)relevant[2]=find(/^v([([]|$)/);
  const commonBode=section.kind==='bode'&&relevant[1]<0&&relevant[0]>=0&&relevant[2]>=0;
  if(!commonBode&&(relevant.some(i=>i<0)||new Set(relevant).size!==relevant.length))return null;
  const acquisition=section.kind==='time'?[]:relevant.slice(-2).map(i=>i>=0&&scale(names[i+1])?i+1:-1);
  if(commonBode&&acquisition[1]<0&&scale(names[relevant[2]-1]))acquisition[1]=relevant[2]-1;
  if(section.kind!=='time'&&!acquisition.some(i=>i>=0))return null;
  const baseColumns=columns(section,mode).length;
  return {ranges:acquisition.some(i=>i>=0),rows:rows.map(row=>{
   const values=relevant.map(i=>row[i]?.trim()||'');
   while(values.length<baseColumns)values.push('');
   if(acquisition.some(i=>i>=0))values.push(...acquisition.map(i=>row[i]?.trim()||''));
   if(section.kind==='diodeIV'){
    const resistance=find(/^r(?:\(|$)/);
    if(resistance>=0)values.push(row[resistance]?.trim()||'',scale(names[resistance+1])?row[resistance+1]?.trim()||'':'');
   }
   return values;
  })};
 }
 function clipboard(text,columnCount){
  const table=text.includes('\t')?D.csvRows(text,'\t').rows:
   text.split(/\r\n|\n|\r/).map(row=>[row.trim()]);
  while(table.length&&!table.at(-1).some(cell=>cell.trim()))table.pop();
  const rows=table.map(row=>{
   const copy=row.map(cell=>cell.trim());
   while(copy.length>1&&!copy.at(-1))copy.pop();
   return copy;
  });
  if(!rows.length)throw Error('Non ci sono celle da incollare.');
  const numeric=cell=>{try{return Number.isFinite(number(cell));}catch{return false;}};
  if(rows.length>1&&rows[0].some(cell=>cell&& !numeric(cell))&&rows[0].every(cell=>!cell||!numeric(cell))&&
     rows[1].some(numeric))rows.shift();
  if(rows.some(row=>row.length>columnCount))throw Error('Hai copiato più colonne di quelle disponibili a partire da questa cella.');
  return rows;
 }
 return {sections,slot,base,recordId,isCapture,columns,rangeColumns,auxiliaryColumns,canEstimate,detailsFor,automaticSigma,
  scalarSigma,defaults,toDataset,partialTables,photos,suggestedInputs,truthVoltages,bankRows,results,clipboardLogbook,clipboard,number,
  reportTables,traceGroups,meterTargets,meterFunctions};
});
