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
 const expect=(definition,low,high)=>({...definition,limits:[low,high]});
 const supply=[expect(v('Alimentazione V+'),3,25),{...expect(v('Alimentazione V−'),3,25),magnitude:true}];
 const amp=[...supply,r('R₁'),r('Rf')];
 const cableCap=expect(c('Capacità dei cavi','pF'),5e-12,1.5e-9);
 const pulseDuration=expect(t('Durata impulso'),.05e-6,500e-6);
 const pre=[...supply,r('Rin'),r('Rf pre'),expect(c('Cf pre','pF'),20e-12,3e-9),cableCap,v('Ingresso impulso'),f('Frequenza'),pulseDuration];
 const shRes=name=>expect(r(name),390,1e6),shCap=name=>expect(c(name,'pF'),22e-12,22e-9);
 const sh=[...supply,shRes('Rsh1'),shRes('Rsh2'),shCap('Csh1'),shCap('Csh2'),cableCap];
 const shape=[v('Picco Vsh','mV'),expect(t('Tempo al picco'),0,5e-3),v('Undershoot','mV'),v('Vsh a 10 τ','mV')];
 const final=[r('Ri'),r('Rgain'),r('Rbias'),pulseDuration,v('Ingresso impulso'),v('OUT al picco'),v('Bias di uscita')];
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
 const ripple=expect(v('Ripple picco-picco','mV'),0,25),filterCap=expect(c('Condensatore','µF'),1e-6,220e-6);
 const rectifier=[r('R₁'),pp('Ingresso'),f('Frequenza'),v('Vout DC'),ripple];
 const outputRipple=(id,name,loaded)=>bank(id,name,[expect(f('Frequenza'),...(id==='fast'?[200,10000]:[10,500])),...(loaded?[expect(r('Carico RL'),470,100e3)]:[]),v('Vout DC'),ripple]);
 const interval=(name,unit='µs')=>({...t(name,unit),scope:'interval'});
 const rcPoint=(id,name)=>bank(id,name,[pp('Vpp ingresso'),pp('Vpp uscita'),interval('τ al cursore (1/e)','ms')]);
 const logicSupply=expect(v('VDD'),2,12);
 const logicTrace=(id,name,reference)=>({...time(id,name,id==='ingressi'?'IN2':'OUT'),aux:[reference+' (V)'],reference});
 const logic=(two,{resistive=false,staticInputs=false}={})=>[
  setup([logicSupply,...(staticInputs?[v('A impostato · alto'),v('B impostato · alto')]:
   two?[pp('Ingresso A'),f('Frequenza A'),pp('Ingresso B'),f('Frequenza B')]:[pp('Ingresso'),f('Frequenza')]),...(resistive?[r('RD')]:[])]),
  {...bank('livelli','Tabella di verità', (two?['00','01','10','11']:['0','1']).map(state=>v('OUT · '+state))),logicInputs:staticInputs},
  ...(staticInputs?[{...time('tempo','Segnale logico nel tempo'),legacy:true}]:two?[logicTrace('ingressi','Tracce · IN1 e IN2','IN1'),logicTrace('tempo','Tracce · IN1 e OUT','IN1')]:
   [logicTrace('tempo','Tracce · IN e OUT','IN')])
 ];
 const capture={
  rc:[setup([expect(r('Resistenza'),1e3,10e6),expect(c('Condensatore'),100e-12,10e-6),pp('Ingresso')]),rcPoint('punti-bnc','Letture al cursore · BNC'),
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
   bank('rapido','2.4 · Shaping rapido',[shRes('Rsh1′'),shRes('Rsh2′'),...shape]),time('tempo-rapido','2.4 · Traccia shaping rapido'),{...bode('kHz'),legacy:true}],
  noninverting:[{...setup([...final,v('Picco SHAPER','mV'),field('Guadagno richiesto','V/V'),field('Guadagno misurato','V/V')]),name:'3.1 · Stadio finale con bias'},
   bank('senza-bias','3.1 · Senza bias',[r('Ri'),r('Rf'),v('Picco SHAPER','mV'),v('OUT al picco'),field('Guadagno misurato','V/V')]),
   time('tempo','3.1 · Traccia con bias'),time('traccia-senza','3.1 · Traccia senza bias'),
   {...vtc(),legacy:true},{...bode('kHz'),legacy:true},{...band(),legacy:true}],
  'detector-chain':[setup([...final,v('Picco PRE'),v('Picco SHAPER','mV')]),time('tempo','Risposta della catena'),
   {...charge(),name:'3.2 · Linearità della catena'},{...bode('kHz'),name:'3.3 · Risposta in frequenza'},
   {...band(),name:'3.3 · Banda misurata',fields:[...band().fields.slice(0,2),f('Banda misurata')]}],
  'diode-iv':[setup([expect(r('R₁','Ω'),200,5e3),expect(r('R₂'),2e3,50e3),expect(r('R₃'),20e3,500e3),expect(r('R₄','MΩ'),200e3,5e6)]),series('iv','Caratteristica del diodo','diodeIV','Vᴅ','Iᴅ','mV','µA',
   {aux:['R usata (Ω)','Scala R']})],
  'half-wave':[setup([...rectifier,v('Tensione di soglia'),pp('Uscita in AC'),v('Vin DC')]),time('tempo','Raddrizzamento a semionda')],
  'half-wave-rc':[{...setup([...rectifier,filterCap,r('Carico RL')]),legacy:true},setupFilter(),
   outputRipple('no-load','Senza carico esterno',false),outputRipple('load','Con carico RL',true),outputRipple('fast','Con carico RL · 1 kHz',true),
   time('tempo','Traccia senza carico esterno'),time('carico','Traccia con carico RL'),time('tempo-fast','Traccia con carico RL · 1 kHz')],
  'mos-iv':[setup([expect(r('Resistenza al gate','MΩ'),50e3,10e6),v('VGS del punto Q · lato generatore'),v('VGS con voltmetro al gate'),v('VDS del punto Q'),i('ID del punto Q'),i('ID con voltmetro al gate')]),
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
  'half-adder':[setup([logicSupply,r('RPU'),r('RPD'),r('RSpd')]),bank('livelli','Tabella di verità · somma e riporto',
   ['00','01','10','11'].flatMap(state=>[v('Somma S · '+state),v('Riporto C · '+state)])),time('tempo','Somma S nel tempo')]
 };
 function setupFilter(){return bank('montaggio','Componenti e ingresso',[r('R₁'),filterCap,pp('Ingresso')]);}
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
  const pair=[['Tempo',0],['CH2',2],['CH1',1]];
  const voltages=[['Ingresso',section.kind==='bode'?1:0],['Uscita',section.kind==='bode'?2:1]];
  const axes=section.pair?pair:section.kind==='time'?[['Tempo',0],['Uscita',1]]:
   section.kind==='charge'?[['Carica',null],['Picco',1]]:
   section.kind==='bode'&&mode==='gain'?[['Frequenza',0],['Guadagno',null]]:
   section.kind==='vtc'||section.kind==='bode'?voltages:[[section.x,0],[section.y,1]];
  return axes.map(([name,reading])=>({name,reading,label:'Scala · '+name,range:true}));
 }
 function scaleUnit(section,state,index){
  return state.units[section.fields?index:rangeColumns(section,state.mode)[index]?.reading];
 }
 function instrumentFor(section,state,index){
  const unit=scaleUnit(section,state,index);
  return state.instruments?.[index]??(section.fields?(section.fields[index].scope?'scope':''):
   canEstimate(section,state.mode)&&!D.currentKinds.includes(section.kind)&&unit?'scope':'');
 }
 function auxiliaryColumns(section,mode){
  const first=columns(section,mode).length+rangeColumns(section,mode).length;
  return (section.aux||[]).map((label,i)=>({label,index:first+i}));
 }
 function defaults(section,mode='amplitudes'){
  return {mode,...(cableIndex(section)>=0?{subtractCable:true}:{}),units:columns(section,mode).map(c=>c.initial||''),rows:[],scales:[],showRanges:false,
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
 const instrumentNames={scope:'Oscilloscopio',metrix:'Metrix MTX 3292',agilent:'Agilent U1232A'};
 const timeUnit=unit=>['s','ms','µs','ns'].includes(unit);
 const horizontalUnit=unit=>timeUnit(unit)||quantityUnits.Hz.includes(unit);
 const voltageUnit=unit=>['V','mV','µV','Vpp','mVpp'].includes(unit);
 function scopeScale(text,unit){
  if(timeUnit(unit)||quantityUnits.Hz.includes(unit)){
   const match=text.match(/^([\d.,]+(?:e[+-]?\d+)?)\s*(s|ms|[µμu]s|ns)?\s*(?:\/\s*div)?$/iu);
   const value=match&&optionalNumber(match[1]);
   return value>0?value*D.X[(match[2]||'s').replace(/^[μu]/u,'µ')]:null;
  }
  if(!voltageUnit(unit))return null;
  const match=text.match(/^([\d.,]+(?:e[+-]?\d+)?)\s*(mV|µV|μV|uV|V)?\s*(?:\/\s*div)?$/iu);
  const value=match&&optionalNumber(match[1]);
  return value>0?value*factors[(match[2]||'V').replace(/^[μu]/u,'µ')]:null;
 }
 function scopeSigma(scale,value,unit,changed){
  if(scale===null)return null;
  const time=timeUnit(unit),frequency=quantityUnits.Hz.includes(unit),offset=frequency?1/value:value;
  if(frequency&&!(value>0))return null;
  const standardFactor=1/Math.sqrt(6);
  const reading=.1*scale*standardFactor*(time||frequency?Math.SQRT2:1);
  const scaleSigma=changed ? .03*Math.abs(offset)*standardFactor : 0;
  const sigma=Math.hypot(reading,scaleSigma);
  return frequency?sigma*value*value:sigma;
 }
 function scaleValue(text,unit,instrument,reading){
  if(instrument==='scope')return scopeScale(text,unit);
  const kind=meterFunction(unit),range=meterQuantity(text,unit,kind),magnitude=Math.abs(reading)*factors[unit];
  return instrument&&meterSpec(instrument,unit,kind,range,magnitude)?range.si:null;
 }
 function scaleChanges(section,state){
  const varying=values=>{
   const known=values.filter(value=>value!==null);
   return known.length>1&&Math.max(...known)-Math.min(...known)>Math.min(...known)*1e-10;
  };
  if(section.fields)return section.fields.map((_,i)=>{
   const instrument=instrumentFor(section,state,i),unit=state.units[i];
   const category=instrument==='scope'?(voltageUnit(unit)?'voltage':'time'):meterFunction(unit);
   return varying(section.fields.flatMap((_,j)=>{
    const other=state.units[j],value=optionalNumber(state.rows[j]?.[0]);
    const otherCategory=instrument==='scope'?(voltageUnit(other)?'voltage':'time'):meterFunction(other);
    return category===otherCategory&&instrumentFor(section,state,j)===instrument&&value!==null?
     [scaleValue(state.scales[j]||'',other,instrument,value)]:[];
   }));
  });
  return rangeColumns(section,state.mode).map(({reading},index)=>{
   if(reading===null)return false;
   const instrument=instrumentFor(section,state,index),unit=state.units[reading];
   return varying(state.rows.flatMap(row=>{
    const value=row[reading]||((section.kind==='bode'&&state.mode!=='gain'&&reading===1)?state.inputs?.[0]:'');
    const measured=optionalNumber(value);
    if(measured===null)return [];
    return [scaleValue(rangeValue(section,state,row,index),unit,instrument,measured)];
   }));
  });
 }
 function seriesReadingSigma(section,state,row,index,changes){
  const reading=rangeColumns(section,state.mode)[index]?.reading;
  if(reading==null)return null;
  const unit=state.units[reading],instrument=instrumentFor(section,state,index),value=optionalNumber(row[reading]);
  if(value===null)return null;
  const range=rangeValue(section,state,row,index);
  if(instrument==='scope'){
   const sigma=scopeSigma(scopeScale(range,unit),value*factors[unit],unit,changes[index]);
   return sigma===null?null:sigma/factors[unit];
  }
  return meterSigma(state,row[reading],unit,range,index?'y':'x',instrument,instrument?changes[index]:undefined);
 }
 function automaticSigma(section,state,row,{absolute=false,changes=scaleChanges(section,state)}={}){
  if(!canEstimate(section,state.mode))return null;
  row=prepareRow(section,state,row);
  const out=seriesReadingSigma(section,state,row,1,changes);
  if(out===null)return null;
  if(section.kind==='bode'){
   const input=seriesReadingSigma(section,state,row,0,changes),vin=optionalNumber(row[1]),vout=optionalNumber(row[2]);
   if(input===null||!(vin>0&&vout>0))return null;
   return 20/Math.LN10*Math.hypot(input/vin,out/vout);
  }
  if(section.pair){
   const input=seriesReadingSigma(section,state,row,2,changes);
   return input===null?null:Math.hypot(input*factors[state.units[1]]/factors[state.units[2]],out);
  }
  if(absolute){
   const baselineRow=row.slice();baselineRow[1]=row[2];
   const baseline=seriesReadingSigma(section,state,baselineRow,1,changes);
   return baseline===null?null:Math.hypot(out,baseline);
  }
  return out;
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
 function chargeChecks(section,state){
  return state.rows.flatMap((row,i)=>{
   try{
    const q=number(row[0]),calculated=number(prepareRow(section,state,['',...row.slice(1)])[0]);
    return calculated>0&&Math.abs(q-calculated)>.02*calculated?[i]:[];
   }catch{return [];}
  });
 }
 function hasPoint(section,state,row){
  const count=section.pair||section.kind==='bode'&&state.mode!=='gain'?3:2;
  try{
   const values=Array.from({length:count},(_,i)=>number(row[i]||''));
   return values.every(value=>Number.isFinite(value)&&Math.abs(value)<=1e15)&&
    (section.kind!=='bode'||values[0]>0&&(state.mode==='gain'?state.units[1]==='dB'||values[1]>=0:values[1]>0&&values[2]>0));
  }catch{return false;}
 }
 function pointCount(section,state){
  return state.rows.filter(row=>{
   try{return hasPoint(section,state,prepareRow(section,state,row));}catch{return false;}
  }).length;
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
  const scaleColumns=rangeColumns(section,state.mode).map((column,i)=>({...column,label:scaleLabel(section,state,i)}));
  const ranges=section.aux||scaleColumns.some((_,i)=>rows.some(row=>rangeValue(section,state,row,i)))?scaleColumns:[];
  const aux=auxiliaryColumns(section,state.mode);
  let automaticCount=0;
  const changes=uncertainty==='auto'?scaleChanges(section,state):[];
  const rawRows=rows.map(row=>{
   const values=defs.map((column,j)=>{
    if(column.detail==='sigma'&&uncertainty==='auto'){
     let sigma;
     try{sigma=automaticSigma(section,state,row,{absolute:Boolean(row[2]?.trim())&&kind==='charge',changes});}catch{sigma=null;}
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
  const instruments=instrumentSummary(section,state);
  if(instruments)format.captureInstruments=instruments;
  if(automaticCount)format.captureUncertainty='σ da scala · contributo di scala se varia nella serie'+
   (amplitudes||section.pair||absolute?' · letture indipendenti nella propagazione':'');
  return D.parse(raw,format);
 }
 function scaleLabel(section,state,index){
  const column=rangeColumns(section,state.mode)[index],unit=scaleUnit(section,state,index);
  return instrumentFor(section,state,index)==='scope'?
   (horizontalUnit(unit)?'s/div · ':'V/div · ')+column.name:column.label;
 }
 function instrumentSummary(section,state){
  return rangeColumns(section,state.mode).flatMap(({name},i)=>{
   const label=instrumentNames[instrumentFor(section,state,i)];
   return label?[name+' · '+label]:[];
  }).join(' / ');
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
   const scales=rangeColumns(section,state.mode).map((column,i)=>({...column,label:scaleLabel(section,state,i),index:columns(section,state.mode).length+i,scale:i}));
   const relevant=[...defs,...extra,...(scales.some(column=>state.rows.some(row=>rangeValue(section,state,row,column.scale)))?scales:[])];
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
  if(id==='mos-iv'&&section.id==='out1')return [String(qGate(saved['mos-iv:banco'])??'')];
  return [];
 }
 function scalarSigma(field,state,index,changes){
  if(state.uncertainty!=='auto')return null;
  const value=optionalNumber(state.rows[index]?.[0]);
  if(value===null)return null;
  const unit=state.units[index],range=state.scales[index]||'',instrument=state.instruments?.[index]??(field.scope?'scope':'');
  if(instrument==='scope'){
   const sigma=scopeSigma(scopeScale(range,unit),value*factors[unit],unit,changes?.[index]);
   return sigma===null?null:sigma/factors[unit];
  }
  return meterSigma(state,state.rows[index][0],unit,range,String(index),instrument,instrument?changes?.[index]:undefined);
 }
 const factors={...D.X,...D.Y,'Ω':1,'kΩ':1e3,'MΩ':1e6,F:1,mF:1e-3,'µF':1e-6,nF:1e-9,pF:1e-12};
 const meterFunctions={voltage:['Tensione DC','V'],current:['Corrente DC','A'],resistance:['Resistenza','Ω'],capacitance:['Capacità','F'],frequency:['Frequenza','Hz']};
 const meterFunction=unit=>Object.keys(meterFunctions).find(key=>(quantityUnits[meterFunctions[key][1]]?.includes(unit)||key==='capacitance'&&unit==='mF'));
 // Broad plausibility checks for the teaching bench, in base units. They never
 // depend on the simulation parameters, which can themselves come from these readings.
 const readingBounds={
  V:[-30,30],Vpp:[0,50],A:[-0.05,0.05],s:[0,30],Hz:[.1,20e6],
  'Ω':[50,20e6],F:[5e-12,1e-3],C:[-20e-9,20e-9],'V/V':[0,1e4],dB:[-140,90],'°':[-1440,1440]
 };
 const unitFamily=unit=>Object.keys(quantityUnits).find(key=>quantityUnits[key].includes(unit))||
  (['pC','nC'].includes(unit)?'C':unit);
 const bodeAmplitude=[0,50,true],transimpedance=[0,500e6];
 const fastExperiments=new Set(['preamp','shaper','shaper-buffer','preamp-shaper','pz-shaper','noninverting','detector-chain']);
 const logicExperiments=new Set(['nmos-inverter','nmos-nor','nmos-nand','cmos-inverter','cmos-nor','cmos-nand','half-adder']);
 function sheetLimits(id,section,state){
  const warnings=[];
  state.rows.forEach((row,i)=>{
   const si=col=>optionalNumber(row[col])*factors[state.units[col]];
   const reason=section.kind==='mosTransfer'&&(si(0)>4.5||si(1)>.004)?
     'Giornata 5 · limiti al banco di 4,5 V per VGS e 4 mA per ID':
     id==='mos-amplifier'&&section.kind==='vtc'&&si(0)>1?'Giornata 6 · massimo 1 Vpp in ingresso al banco':'';
   if(reason)warnings.push({row:i,reason});
  });
  return warnings;
 }
 function checkReadings(experiment,section,state,recordedSupply){
  const issues=[];
  let checked=0;
  const logic=logicExperiments.has(experiment),supply=recordedSupply>=2&&recordedSupply<=12?recordedSupply:5;
  const logicVoltage=[-.6,supply+Math.max(.8,.25*supply)],logicAmplitude=[0,logicVoltage[1]-logicVoltage[0]];
  function inspect(raw,unit,bounds,where,{instrument,scale,magnitude=false}={}){
   if(!raw?.trim()||!bounds)return;
   checked++;
   const value=optionalNumber(raw),factor=factors[unit]||1;
   if(value===null||!Number.isFinite(value*factor)){
    issues.push({...where,reason:'numero'});
    return;
   }
   const si=value*factor,reading=magnitude?Math.abs(si):si;
   const [low,high,exclusiveLow]=bounds,tolerance=1e-12*Math.max(Math.abs(low),Math.abs(high));
   if(exclusiveLow&&reading<=low){
    issues.push({...where,reason:'positivo'});
    return;
   }
   if(reading<low-tolerance||reading>high+tolerance){
    issues.push({...where,reason:'intervallo',low:low/factor,high:high/factor,unit,magnitude});
    return;
   }
   if(instrument==='metrix'||instrument==='agilent'){
    const range=meterQuantity(scale,unit,meterFunction(unit));
    if(range&&Math.abs(si)>1.1*range.si)issues.push({...where,reason:'scala',scale});
   }
  }
  if(section.fields){
   section.fields.forEach((definition,row)=>{
    const unit=state.units[row],family=unitFamily(unit);
    const bounds=logic&&family==='V'?logicVoltage:logic&&family==='Vpp'?logicAmplitude:readingBounds[family];
    inspect(state.rows[row]?.[0],unit,definition.limits||bounds,{row,column:0},
     {instrument:instrumentFor(section,state,row),scale:state.scales[row],magnitude:definition.magnitude});
    if(section.logicInputs)for(const column of [1,2])
     inspect(state.rows[row]?.[column],'V',logicVoltage,{row,column});
   });
   return {issues,checked};
  }
  const ranges=rangeColumns(section,state.mode),timeLimit=fastExperiments.has(experiment)?.1:30;
  const domain=section.kind==='time'?[-timeLimit,timeLimit]:
   section.kind==='diodeIV'?[-.2,2]:section.kind==='mosTransfer'?[-.5,6.5]:section.kind==='mosOutput'?[-.5,25]:null;
  const current=section.kind==='diodeIV'?[-10e-6,.03]:D.currentKinds.includes(section.kind)?[-50e-6,.015]:null;
  const yUnit=state.units[section.pair?2:1];
  const checks=columns(section,state.mode).flatMap((def,column)=>{
   if(def.detail==='sigma'&&state.uncertainty!=='manual'||(def.detail==='phase'||def.detail==='phaseSigma')&&!state.includePhase)return [];
   const unit=def.axis==='y'?yUnit:state.units[column]||def.initial;
   const family=unitFamily(unit);
   const bounds=section.kind==='bode'&&state.mode==='gain'&&family==='Ω'?transimpedance:readingBounds[family];
   let expected=bounds;
   if(def.detail==='sigma'||def.detail==='phaseSigma')expected=bounds?[0,Math.max(Math.abs(bounds[0]),Math.abs(bounds[1]))]:null;
   else if(column===0&&domain)expected=domain;
   else if(column===1&&current)expected=current;
   else if(section.kind==='bode'&&state.mode!=='gain'&&(column===1||column===2))expected=bodeAmplitude;
   else if(section.kind==='vtc'&&column<2)expected=readingBounds.Vpp;
   else if(logic&&family==='V')expected=logicVoltage;
   const scaleIndex=ranges.findIndex(range=>range.reading===column);
   return [{column,unit,expected,scaleIndex,instrument:scaleIndex<0?null:instrumentFor(section,state,scaleIndex)}];
  });
  const auxiliary=auxiliaryColumns(section,state.mode).map(({index},i)=>{
   const unit=section.kind==='diodeIV'?['Ω',''][i]:section.kind==='charge'?['µs','Hz'][i]:'V';
   const bounds=section.kind==='charge'&&i===0?[.05e-6,500e-6]:logic?logicVoltage:readingBounds[unitFamily(unit)];
   return {index,unit,bounds};
  });
  for(const [row,values] of state.rows.entries()){
   for(const {column,unit,expected,scaleIndex,instrument} of checks)
    inspect(values[column],unit,expected,{row,column},{instrument,scale:scaleIndex<0?null:rangeValue(section,state,values,scaleIndex)});
   for(const {index,unit,bounds} of auxiliary){
    if(section.kind==='diodeIV'&&/^R[1-4]$/i.test(values[index]?.trim()))continue;
    inspect(values[index],unit,bounds,{row,column:index});
   }
  }
  const setupUnits=section.kind==='charge'?['kΩ','V']:section.kind==='bode'&&state.mode!=='gain'?['Vpp']:
   D.currentKinds.includes(section.kind)?['V']:[];
  (section.inputs||[]).forEach((_,setup)=>{
   const unit=setupUnits[setup];
   const bounds=section.kind==='bode'?bodeAmplitude:readingBounds[unitFamily(unit)];
   inspect(state.inputs[setup],unit,bounds,{setup});
  });
  return {issues,checked};
 }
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
 // The range, resolution, percentage of reading and digit count follow the
 // course tables 3.1–3.6. Metrix capacitance uses its manufacturer manual.
 const meterTables={
  agilent:{
   voltage:[['600 mV',1e-4,.5,2],['6 V',.001,.5,2],['60 V',.01,.5,2],['600 V',.1,.5,2]],
   current:[['60 µA',1e-8,1,2],['600 µA',1e-7,1,2],['6 A',.001,1,3],['10 A',.01,1,3]],
   resistance:[['600 Ω',.1,.9,3],['6 kΩ',1,.9,3],['60 kΩ',10,.9,3],['600 kΩ',100,.9,3],
    ['6 MΩ',1000,.9,3],['60 MΩ',10000,1.5,3]],
   capacitance:[['1 µF',1e-9,1.9,2],['10 µF',1e-8,1.9,2],['100 µF',1e-7,1.9,2],['1 mF',1e-6,1.9,2],['10 mF',1e-5,1.9,2]],
   frequency:[['99.99 Hz',.01,.1,2],['999.9 Hz',.1,.1,2],['9.999 kHz',1,.1,2],['99.99 kHz',10,.1,2]]
  },
  metrix:{
   voltage:[['100 mV',1e-6,.1,30],['1 V',1e-5,.05,8],['10 V',1e-4,.03,8],['100 V',.001,.03,8],['1000 V',.01,.035,8]],
   current:[['1 mA',1e-8,.1,15],['10 mA',1e-7,.08,8],['100 mA',1e-6,.08,8],['1 A',1e-5,.15,8],['10 A',1e-4,.5,15],['100 A',1e-3,.5,15,20]],
   resistance:[['100 Ω',.01,.2,10],['1 kΩ',.01,.1,8],['10 kΩ',.1,.07,8],['100 kΩ',1,.07,8],['1 MΩ',10,.07,8],
    ['10 MΩ',100,1,80],['100 MΩ',1000,3,80,50e6]],
   capacitance:[['1 nF',1e-12,2.5,15],['10 nF',1e-11,1,8],['100 nF',1e-10,1,8],['1 µF',1e-9,1,10],
    ['10 µF',1e-8,1,10],['100 µF',1e-7,1,10],['1 mF',1e-6,1,15],['10 mF',1e-5,1.5,15]],
   frequency:[['100 Hz',.001,.02,10],['1 kHz',.01,.02,10],['10 kHz',.1,.02,10],['100 kHz',1,.02,10],['1 MHz',10,.02,10],['5 MHz',100,.02,10]]
  }
 };
 function instrumentsFor(unit){
  const scope=voltageUnit(unit)||horizontalUnit(unit);
  const meter=Boolean(meterFunction(unit));
  return [...(scope?['scope']:[]),...(meter?['metrix','agilent']:[])];
 }
 function sameMeterScale(a,b,unit){
  const kind=meterFunction(unit),first=meterQuantity(a,unit,kind),second=meterQuantity(b,unit,kind);
  return Boolean(first&&second&&Math.abs(first.si-second.si)<first.si*1e-10);
 }
 const meterScales=(instrument,unit)=>(meterTables[instrument]?.[meterFunction(unit)]||[]).map(([label])=>label);
 function meterSpec(instrument,unit,kind,range,magnitude){
  if(!range||!(magnitude<=range.si*(1+1e-12)))return null;
  if(kind==='frequency'&&magnitude<(instrument==='agilent'?5:10))return null;
  if(instrument==='agilent'&&kind==='current'&&magnitude>600e-6&&magnitude<.001)return null;
  const profile=meterTables[instrument]?.[kind]?.find(([label])=>
   Math.abs(meterQuantity(label,unit,kind).si-range.si)<range.si*1e-10);
  return profile&&(profile[4]===undefined||magnitude<=profile[4])?profile:null;
 }
 function meterSigma(state,reading,unit,range,channel,instrument,changed){
  const value=optionalNumber(reading),kind=meterFunction(unit);
  if(value===null||!kind)return null;
  const actual=meterQuantity(range,unit,kind),magnitude=Math.abs(value)*factors[unit];
  if(instrument){
   const profile=meterSpec(instrument,unit,kind,actual,magnitude);
   if(!profile)return null;
   const [,step,percent,digits]=profile;
   return Metrology.standard(digits*step+(changed?percent/100*magnitude:0),'rectangular')/factors[unit];
  }
  if(range?.trim()&&!actual||actual&&magnitude>actual.si*(1+1e-12))return null;
  const profiles=(state.meters||[]).flatMap(([model,fn,port,step,pc,dg,target])=>{
   if(!model.trim()||kind!==fn||target&&target!==channel)return [];
   const span=meterQuantity(port,unit,kind),resolution=span&&meterQuantity(step,span.unit,kind);
   const percent=optionalNumber(pc),digits=optionalNumber(dg);
   if(!resolution||resolution.si>span.si||percent===null||percent<0||digits===null||!Number.isInteger(digits)||digits<0||
    magnitude>span.si*(1+1e-12)||actual&&Math.abs(span.si-actual.si)>span.si*1e-10)return [];
   // A generic specification requires the observed range. An assigned reading may use its explicitly recorded profile.
   if(!actual&&target!==channel)return [];
   const bound=(changed===false?0:(percent/100)*magnitude)+digits*resolution.si;
   const standard=Number.isFinite(bound)?Metrology.standard(bound,'rectangular')/factors[unit]:null;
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
 // Older projects may have only the device voltage and no distinct loading trial.
 function qGate(state){
  return numericReading(state,1)??(state?.units.length===5||state?.legacyGate?numericReading(state,2):null);
 }
 function cableIndex(section){return section.fields?.findIndex(f=>f===cableCap)??-1;}
 function correctsCable(section,state,row){
  const index=cableIndex(section);
  return Boolean(state?.subtractCable&&index>=0&&row!==index&&section.fields[row].initial==='pF'&&numericReading(state,index)>0);
 }
 function modelReading(section,state,row){
  const raw=numericReading(state,row);
  return raw!==null&&correctsCable(section,state,row)?raw-numericReading(state,cableIndex(section)):raw;
 }
 function sameReading(a,b){
  return a===b||a!==null&&b!==null&&Math.abs(a-b)<=1e-12*Math.max(Math.abs(a),Math.abs(b));
 }
 function withReading(section,state,index,value,preferredUnit){
  const next=structuredClone(state||defaults(section)),def=section.fields[index];
  const savedUnit=state?.units[index];
  const unit=def.units.includes(savedUnit)?savedUnit:def.units.includes(preferredUnit)?preferredUnit:def.initial;
  while(next.rows.length<=index)next.rows.push([]);
  if(state?.units.length===5&&section.fields.length===6&&section.fields[1].label.includes('VGS')&&numericReading(state,1)===null)next.legacyGate=true;
  if(next.legacyGate&&[1,2,5].includes(index))delete next.legacyGate;
  next.units=section.fields.map((field,i)=>next.units[i]||field.initial);
  next.units[index]=unit;
  next.rows[index][0]=String(Number((value/(factors[unit]||1)).toPrecision(12)));
  return next;
 }
 function rcSummary(doc){
  const banks=doc.comparisonStudy?.capture||{},get=(section,i)=>numericReading(banks['rc:'+section],i);
  const resistance=get('banco',0),capacitance=get('banco',1),frequency=get('taglio',2);
  const cursor=(id,i)=>{
   const section=sections('rc').find(s=>s.id===id),state=banks['rc:'+id],value=get(id,i);
   const sigma=state?scalarSigma(section.fields[i],state,i,scaleChanges(section,state)):null;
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
   const ref=index===2?qGate(reference):numericReading(reference,index),now=index===4?(direct??fromResistor):numericReading(current,index);
   return [label,ref===null?null:ref*factor,now===null?null:now*factor,now===null||ref===null?null:(now-ref)*factor];
  });
  return {title:'Punto Q · confronto tra le due giornate',
   head:['Grandezza','Riferimento · G5','Verifica · G6','Scarto · G6 − G5'],rows,
   note:direct===null&&fromResistor!==null?'ID della verifica calcolata dalla caduta su RD.':''};
 }
 function cmosSummary(doc,id){
  const state=doc.comparisonStudy?.capture?.[id+':livelli'];
  const fields=sections(id).find(section=>section.id==='livelli').fields;
  const ranges=state?.scales.some(value=>value.trim()),changes=state?scaleChanges({fields},state):[];
  const uncertainty=fields.map((field,i)=>{
   const sigma=state?scalarSigma(field,state,i,changes):null;
   return sigma===null?null:sigma*factors[state.units[i]];
  });
  const hasSigma=uncertainty.some(value=>value!==null);
  const legacy=doc.extraStudy?.records?.[id]?.voltages;
  const rows=['00','01','10','11'].map((bits,index)=>[
   bits,optionalNumber(state?.rows[index]?.[1]),optionalNumber(state?.rows[index]?.[2]),
   state?numericReading(state,index):legacy?.[index]??null,
   ...(hasSigma?[uncertainty[index]]:[]),...(ranges?[scaleCaption({fields},state,index)||null]:[])
  ]);
  return {title:'Tabella di verità · letture al banco',
   head:['Stati A B','A impostato (V)','B impostato (V)','Y misurata (V)',...(hasSigma?['σ Y (V)']:[]),...(ranges?['Scala Y']:[])],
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
   const targets=new Map(meterTargets(section));
   if(profiles.length)tables.push({title:'Multimetro · '+section.name,
    head:['Modello','Funzione','Scala','Risoluzione','% lettura','Digit','Lettura'],
    rows:profiles.map(([model,fn,range,step,pc,dg,channel])=>
     [model,meterFunctions[fn]?.[0],range,step,optionalNumber(pc),optionalNumber(dg),targets.get(channel)]),
    note:state.uncertainty==='auto'?'σ da specifica del costruttore, con distribuzione rettangolare.':''});
   if(state?.uncertainty==='auto'&&['time','vtc',...D.currentKinds].includes(section.kind)){
    const changes=scaleChanges(section,state),y=section.pair?2:1;
    const rows=cleanRows(state.rows).map(row=>{
     const x=optionalNumber(row[0]),out=optionalNumber(row[y]),input=section.pair?optionalNumber(row[1]):null;
     const sx=seriesReadingSigma(section,state,row,0,changes),sy=automaticSigma(section,state,row,{changes});
     const value=section.pair?(out===null||input===null?null:out-input*factors[state.units[1]]/factors[state.units[y]]):out;
     return [x,sx,value,sy];
    });
    if(rows.some(row=>row[1]!==null||D.currentKinds.includes(section.kind)&&row[3]!==null))tables.push({
     title:'Incertezze · '+section.name,
     head:[section.x+' ('+state.units[0]+')','σ ('+state.units[0]+')',(section.pair?'Vᴮ − Vᴬ':section.y)+' ('+state.units[y]+')','σ ('+state.units[y]+')'],
     rows,sigma:[0,1,2,3],note:instrumentSummary(section,state)});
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
   const changes=state?.uncertainty==='auto'?scaleChanges(section,state):[];
   const captureColumn=(column,scale)=>{
    return state.rows.flatMap(row=>{
     const x=optionalNumber(row[0]),y=optionalNumber(row[column]);
     if(x===null||y===null)return [];
     let sigma=null;
     if(column===1){
      try{
       sigma=state.uncertainty==='auto'?automaticSigma(section,state,row,{changes}):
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
  if(id==='preamp'){
   const def=sections(id)[0],cf=modelReading(def,saved['preamp:banco'],4),rf=get('banco',3);
   if(cf>0&&rf>0)add('τ PRE · Rf × Cf',rf*cf*1e6,'µs');
  }
  if(id==='difference'){
   const a1=-Math.abs(slope('a1')),a2=Math.abs(slope('a2')),ac=Math.abs(slope('comune')),ad=(a2-a1)/2;
   add('A₁ · stima dal fit',a1,'V/V');add('A₂ · stima dal fit',a2,'V/V');
   add('Aᴅ · stima dal fit',ad,'V/V');add('|A꜀| · stima dal fit',ac,'V/V');
   if(ad>0&&ac>0)add('CMRR · stima dal fit',20*Math.log10(ad/ac),'dB');
  }
  if(id==='mos-iv'){
   const pairLabel=(a,b)=>a&&b?' · '+[a,b].map(p=>Number(p.x.toPrecision(6)).toLocaleString('it-IT',{maximumSignificantDigits:6})).join(' e ')+' V':'';
   const [before,after]=range('out1',get('banco',3));
   const lambda=before&&after?(after.y-before.y)/(before.y*after.x-after.y*before.x):NaN;
   add('λ · dai punti attorno a Q'+pairLabel(before,after),lambda,'1/V');
   const [low,high]=range('transfer',qGate(saved['mos-iv:banco'])??NaN);
   if(low?.y>0&&high?.y>low.y){
    const ratio=Math.sqrt(high.y/low.y),threshold=(ratio*low.x-high.x)/(ratio-1);
    add('Vₜₙ · dai punti attorno a Q'+pairLabel(low,high),threshold,'V');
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
 function scaleCaption(section,state,index){
  const name=instrumentNames[instrumentFor(section,state,index)],scale=state.scales[index];
  return scale?[name,scale].filter(Boolean).join(' · '):'';
 }
 function bankRows(doc,id){
  const saved=doc.comparisonStudy?.capture||{};
  return sections(id).filter(section=>section.fields&&!section.logicInputs).flatMap(section=>{
   const state=saved[slot(id,section)];
   if(!state)return [];
   const changes=scaleChanges(section,state);
   const readings=section.fields.flatMap((field,index)=>{
    const value=state.rows[index]?.[0];
    if(!value?.trim())return [];
    try{
     const label=section.id==='banco'||['tempo','livelli'].includes(section.id)?field.label:section.name+' · '+field.label;
     const reading=[label,number(value),state.units[index],scaleCaption(section,state,index)];
     const sigma=scalarSigma(field,state,index,changes);
     return [sigma===null?reading:[...reading,sigma]];
    }
    catch{return [];}
   });
   section.fields.forEach((f,i)=>{
    const value=modelReading(section,state,i);
    if(correctsCable(section,state,i)&&value>0)readings.push([f.label+' · al netto dei cavi',value*1e12,'pF','']);
   });
   if(state.conditions?.trim())readings.push([section.name+' · Strumento e condizioni',state.conditions.trim(),'']);
   return readings;
  }).concat(results(doc,id));
 }
 function clipboardLogbook(section,mode,text,withSources=false){
  if(!section.kind||section.pair||!text.includes('\t'))return null;
  const table=D.csvRows(text,'\t').rows;
  const prefix=table.length>2&&table[0].every(cell=>!cell.trim()||/^(?:m?V(?:pp)?|k?Hz|[µu]A)$/i.test(cell.trim()))?table.shift():[];
  const [header,...rows]=table;
  if(!header||!rows.length)return null;
  const names=header.map(s=>s.trim().toLowerCase().replace(/[_\s]/g,'').replace(/µ/g,'u'));
  const find=re=>{
   const hits=names.flatMap((value,i)=>re.test(value)?[i]:[]);
   if(hits.length>1)throw Error('Più colonne corrispondono a '+header[hits[0]]+'. Copia una sola serie alla volta.');
   return hits[0]??-1;
  };
  const scale=name=>/v\/div|fondoscala|t\/div/.test(name||'');
  let relevant;
  const mapped=(indices,ranges)=>{
   const result={ranges,rows:rows.map(row=>indices.map(i=>row[i]?.trim()||''))};
   if(withSources)result.sources=indices.map(i=>i<0?null:{name:header[i],unit:prefix[i],index:i});
   const db=find(/^a[([]db/);
   if(withSources&&section.kind==='bode'&&db>=0&&relevant[1]>=0){
    const sample=rows.find(row=>optionalNumber(row[relevant[1]])>0&&optionalNumber(row[relevant[2]])>0&&optionalNumber(row[db])!==null);
    if(sample){
     const delta=20*Math.log10(number(sample[relevant[2]])/number(sample[relevant[1]]))-number(sample[db]);
     if(Math.abs(delta-60)<.5)result.sources[2].inferred='mVpp';
    }
   }
   return result;
  };
  switch(section.kind){
   case 'charge':{
    const q=find(/^qin|^q[([]/),peak=find(/^(vmax|vout|picco)/),duration=find(/^t([([]|$)/),frequency=find(/^(f[([]|f$|frequenz)/);
    if(q<0||peak<0)return null;
    const range=scale(names[peak+1])?peak+1:-1;
    return mapped([q,peak,-1,-1,-1,range,duration,frequency],range>=0);
   }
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
  const ranges=acquisition.some(i=>i>=0);
  const indices=relevant.slice();
  while(indices.length<columns(section,mode).length)indices.push(-1);
  if(ranges)indices.push(...acquisition);
  if(section.kind==='diodeIV'){
   const resistance=find(/^r(?:\(|$)/);
   if(resistance>=0){
    if(!ranges)indices.push(-1,-1);
    indices.push(resistance,scale(names[resistance+1])?resistance+1:-1);
   }
  }
  return mapped(indices,ranges);
 }
 function pasteUnit(source,units,fallback){
  const explicit=source?.name.match(/[[(]([^()\[\]]+)[)\]]/u)?.[1]||source?.unit;
  if(!explicit)return source?.inferred||fallback;
  const symbol=explicit.trim().replace(/^[uμ]/u,'µ');
  const unit=units.find(u=>u===symbol)||units.find(u=>u.replace(/pp$/,'')===symbol);
  if(!unit)throw Error('Unità non compatibile per '+source.name+' ('+symbol+').');
  return unit;
 }
 function convertCell(text,from,to){
  if(!text.trim()||from===to)return text;
  const value=number(text)*factors[from]/factors[to];
  if(!Number.isFinite(value))throw Error('Conversione non valida da '+from+' a '+to+'.');
  return String(Number(value.toPrecision(15)));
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
  scalarSigma,pointCount,chargeChecks,inUnit:(value,unit)=>value/(factors[unit]||1),convertCell,pasteUnit,defaults,checkReadings,sheetLimits,modelReading,correctsCable,cableIndex,qGate,numericReading,sameReading,withReading,toDataset,partialTables,photos,suggestedInputs,truthVoltages,bankRows,results,clipboardLogbook,clipboard,number,
  reportTables,traceGroups,meterTargets,meterFunctions,instrumentNames,instrumentFor,meterScales,scaleUnit,scaleChanges,seriesReadingSigma,sameMeterScale,horizontalUnit,instrumentsFor};
});
