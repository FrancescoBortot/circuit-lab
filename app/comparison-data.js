/* Original observations, explicit units and column interpretation. No simulation here. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./rc-analysis'));else root.ComparisonData=factory(root.RCAnalysis);})(typeof globalThis!=='undefined'?globalThis:this,function(R){
 'use strict';const X={s:1,ms:1e-3,'µs':1e-6,ns:1e-9,Hz:1,kHz:1e3,MHz:1e6,C:1,nC:1e-9,pC:1e-12,Vpp:1,mVpp:1e-3,V:1,mV:1e-3,A:1,mA:1e-3,'µA':1e-6},Y={V:1,mV:1e-3,Vpp:1,mVpp:1e-3,'µV':1e-6,'V/V':1,dB:1,'Ω':1,A:1,mA:1e-3,'µA':1e-6};
 const limits={maxBytes:750000,maxPoints:20000};
 const csvRows=(text,delimiter='auto')=>R.rows(text,delimiter,limits);
 const instrumentRows=table=>R.instrumentTable(table,limits.maxPoints);
 const observedValue=(kind,point)=>kind==='charge'&&point.baseline!==undefined?point.y-point.baseline:point.y;
 const recordBase=key=>key.replace(/:run-[a-zA-Z0-9-]+$/,'');
 function collections(study,base){
  return Object.entries(study?.records||{}).filter(([id])=>recordBase(id)===base).reverse();
 }
 const channels={v2:'V₂',aux:'Vₒ′'};
 const storesRawOnly=(key,f,raw='')=>key.startsWith('precision-rectifier:time')||f.subtractColumn!==undefined||raw.length>100000;
 const channelLabel=f=>channels[f?.target]||(f?.subtractColumn!=null?'Vᴮ − Vᴬ':null);
 const currentKinds=['diodeIV','mosOutput','mosTransfer'];
 const unitsByAxis={time:['s','ms','µs','ns'],bode:['Hz','kHz','MHz'],charge:['C','nC','pC'],vtc:['Vpp','mVpp'],dc:['V','mV','A','mA','µA'],
  ...Object.fromEntries(currentKinds.map(kind=>[kind,['V','mV']]))};
 const xUnits=kind=>Object.hasOwn(unitsByAxis,kind)?unitsByAxis[kind]:[];
 const yUnits=kind=>kind==='vtc'?['Vpp','mVpp','V','mV','µV']:kind==='bode'?['V/V','dB','Ω']:currentKinds.includes(kind)?['A','mA','µA']:['V','mV','µV'];
 function parse(raw,format={}){if(typeof raw!=='string'||new TextEncoder().encode(raw).length>limits.maxBytes)throw Error('CSV ammesso fino a 750 kB.');const f={kind:'time',header:true,xColumn:0,yColumn:1,sigmaColumn:null,phaseColumn:null,phaseSigmaColumn:null,baselineColumn:null,xUnit:'ms',yUnit:'V',decimal:'.',delimiter:'auto',side:'right',independent:false,...format};
 if(f.capture!==undefined&&f.capture!==true||
    f.captureObservationsOnly!==undefined&&(f.captureObservationsOnly!==true||f.kind!=='time')||
    f.captureAmplitudes!==undefined&&(f.kind!=='bode'||!Array.isArray(f.captureAmplitudes)||f.captureAmplitudes.length!==2||
     f.captureAmplitudes.some(unit=>!['Vpp','mVpp'].includes(unit)))||
    f.captureRanges!==undefined&&(!f.captureRanges||!Number.isInteger(f.captureRanges.start)||f.captureRanges.start<2||
     f.captureRanges.start>12||!Array.isArray(f.captureRanges.labels)||f.captureRanges.labels.length>5||
     f.captureRanges.labels.some(label=>typeof label!=='string'||label.length>40))||
    f.captureInstruments!==undefined&&(f.capture!==true||typeof f.captureInstruments!=='string'||f.captureInstruments.length>180)||
    f.captureDrive!==undefined&&(f.kind!=='vtc'||!['v1','v2','common'].includes(f.captureDrive))||
    f.captureBench!==undefined&&(f.kind!=='time'||!['direct','probe'].includes(f.captureBench))||
    f.captureBias!==undefined&&(!Number.isFinite(f.captureBias)||f.captureBias<0||f.captureBias>20||!['mosOutput','mosTransfer'].includes(f.kind)))
  throw Error('Condizioni della misura non valide.');
 if(f.target!==undefined&&(f.kind!=='time'||!Object.hasOwn(channels,f.target)))throw Error('Nodo di confronto non valido.');
 const difference=f.subtractColumn!==undefined;
 if(difference&&(f.kind!=='time'||f.target||!Number.isInteger(f.subtractColumn)||f.subtractColumn<0||f.subtractColumn>40||[f.xColumn,f.yColumn,f.sigmaColumn].includes(f.subtractColumn)))throw Error('Seleziona due colonne diverse per CH1 e CH2, distinte da tempo e incertezza.');
 if(difference&&(!yUnits('time').includes(f.subtractUnit)))throw Error('Unità CH1 non valida.');
 const detected=instrumentRows(csvRows(raw));if(detected){if(difference)throw Error('Usa un CSV con tempo, CH1 e CH2 sulla stessa riga. Questa esportazione Tektronix contiene una sola traccia.');if(f.kind!=='time')throw Error('La traccia Tektronix contiene campioni nel tempo: scegli Transitorio. Non è una tabella di guadagni o ampiezze.');Object.assign(f,{header:false,xColumn:3,yColumn:4,sigmaColumn:null,phaseColumn:null,phaseSigmaColumn:null,baselineColumn:null,xUnit:'s',yUnit:'V',decimal:'.',delimiter:','});if(!['left','right'].includes(f.side)||typeof f.independent!=='boolean')throw Error('Opzioni del confronto non valide.');return{raw,format:f,points:detected.points,instrument:detected.instrument,labels:detected.labels,name:detected.instrument.channel};}
 if(!xUnits(f.kind).includes(f.xUnit)||!yUnits(f.kind).includes(f.yUnit))throw Error('Unità non compatibili con il confronto.');if(!['left','right'].includes(f.side)||typeof f.independent!=='boolean'||typeof f.header!=='boolean'||!['.',','].includes(f.decimal))throw Error('Opzioni del confronto non valide.');
 const mapped=[f.xColumn,f.yColumn,...[f.sigmaColumn,f.phaseColumn,f.phaseSigmaColumn].filter(c=>c!==null)];
 for(const c of mapped)if(!Number.isInteger(c)||c<0||c>40)throw Error('Colonna non valida.');
 if(new Set(mapped).size!==mapped.length)throw Error('Usa due colonne diverse per asse e misura e colonne distinte per fase e incertezze.');
 if(f.phaseSigmaColumn!==null&&(f.kind!=='bode'||f.phaseColumn===null))throw Error('Associa una colonna della fase prima della sua incertezza.');
 if(f.baselineColumn!==null&&(f.kind!=='charge'||!Number.isInteger(f.baselineColumn)||f.baselineColumn<0||f.baselineColumn>40||[f.xColumn,f.yColumn,f.sigmaColumn,f.phaseColumn].includes(f.baselineColumn)))throw Error('La baseline richiede una colonna distinta nel confronto in carica.');
 const table=csvRows(raw,f.delimiter);if(table.delimiter===','&&f.decimal===',')throw Error('Con virgola decimale scegli punto e virgola o tab.');const rows=table.rows.slice(f.header?1:0),points=rows.map((row,i)=>{const number=c=>R.number(row[c]??'',f.decimal),x=number(f.xColumn)*X[f.xUnit],y=number(f.yColumn)*Y[f.yUnit],point={x,y};
 if(difference){
   const ch1=number(f.subtractColumn)*Y[f.subtractUnit];
   if(!Number.isFinite(ch1)||Math.abs(ch1)>1e15)throw Error('CH1 non valido alla riga '+(i+1));
   Object.assign(point,{ch1,ch2:y,y:y-ch1});
 }
 if(f.baselineColumn!==null&&(!f.capture||String(row[f.baselineColumn]??'').trim())){try{point.baseline=number(f.baselineColumn)*Y[f.yUnit];}catch(error){throw Error('Baseline mancante o non valida alla riga '+(i+1));}if(!Number.isFinite(point.baseline)||Math.abs(point.baseline)>1e15)throw Error('Baseline mancante o non valida alla riga '+(i+1));}if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>1e15||Math.abs(y)>1e15||Math.abs(point.y)>1e15||f.kind==='bode'&&(x<=0||f.yUnit!=='dB'&&y<0))throw Error('Valore non valido alla riga '+(i+1));for(const[key,col,scale]of [['sigma',f.sigmaColumn,Y[f.yUnit]],['phase',f.phaseColumn,1],['phaseSigma',f.phaseSigmaColumn,1]])if(col!==null&&String(row[col]??'').trim()){const n=number(col)*scale;if(!Number.isFinite(n)||(key==='sigma'||key==='phaseSigma')&&n<0)throw Error('Incertezza o fase non valida alla riga '+(i+1));point[key]=n;}return point;});
 if(points.length<(f.capture?1:2)||points.length>limits.maxPoints||f.kind!=='charge'&&points.some((p,i)=>i&&p.x<points[i-1].x))throw Error('Servono '+(f.capture?'1':'2')+'–20 000 punti in ordine crescente.');return{raw,format:f,points,labels:f.header?table.rows[0]:[],name:'Dati personali'};
 }
 function validateCapture(capture){
  const strings=(values,limit,length)=>Array.isArray(values)&&values.length<=limit&&
   values.every(value=>typeof value==='string'&&value.length<=length);
  if(!capture||typeof capture!=='object'||Array.isArray(capture)||Object.keys(capture).length>250)
   throw Error('Raccolta delle misure non valida.');
  for(const [key,state] of Object.entries(capture)){
   if(!/^[a-z0-9-]+:[a-z0-9-]+$/.test(key)||key.length>80||!state||!['amplitudes','gain'].includes(state.mode)||
     typeof state.conditions!=='string'||state.conditions.length>500||
     state.lastPaste!==undefined&&(typeof state.lastPaste!=='string'||state.lastPaste.length>500000)||
     state.legacyGate!==undefined&&typeof state.legacyGate!=='boolean'||
     state.subtractCable!==undefined&&typeof state.subtractCable!=='boolean'||
     state.showRanges!==undefined&&typeof state.showRanges!=='boolean'||
     state.includePhase!==undefined&&typeof state.includePhase!=='boolean'||
     state.uncertainty!==undefined&&!['off','auto','manual'].includes(state.uncertainty)||
     state.instruments!==undefined&&(!strings(state.instruments,32,8)||state.instruments.some(value=>!['','scope','agilent','metrix'].includes(value)))||
     state.inputs!==undefined&&!strings(state.inputs,3,48)||
     state.meters!==undefined&&(!Array.isArray(state.meters)||state.meters.length>8||
      !state.meters.every(meter=>strings(meter,7,48)&&meter.length===7&&
       ['','voltage','current','resistance','capacitance','frequency'].includes(meter[1])&&/^(?:[xy]|\d{0,2})$/.test(meter[6])))||
     state.defaultRanges!==undefined&&!strings(state.defaultRanges,3,48)||
     !strings(state.units,32,12)||!strings(state.scales,32,48)||
     !Array.isArray(state.rows)||state.rows.length>5000||!state.rows.every(row=>strings(row,12,48)))
    throw Error('Sezione della raccolta non valida.');
  }
 }
 function validateStudy(s){if(s===undefined)return;if(!s||s.version!==1||!s.records||typeof s.records!=='object'||Array.isArray(s.records)||Object.keys(s.records).length>220)throw Error('Confronti sperimentali non validi.');
 if(s.capture!==undefined)validateCapture(s.capture);
 if(s.photos!==undefined){
  if(!s.photos||typeof s.photos!=='object'||Array.isArray(s.photos)||Object.keys(s.photos).length>40)
   throw Error('Foto del quaderno non valide.');
  for(const [id,photos] of Object.entries(s.photos)){
   if(!/^[a-z0-9-]{1,60}$/.test(id)||!Array.isArray(photos)||photos.length>4||
    photos.some(p=>!p||!/^[-a-z0-9]{1,40}$/.test(p.section)||typeof p.name!=='string'||p.name.length>96||
     !Number.isInteger(p.width)||!Number.isInteger(p.height)||p.width<1||p.height<1||p.width>1600||p.height>1600||
     typeof p.data!=='string'||p.data.length>190000||!p.data.startsWith('/9j/')||
     p.data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(p.data)))
    throw Error('Foto del quaderno non valide.');
  }
 }
 if(s.active!==undefined&&(!s.active||typeof s.active!=='object'||Array.isArray(s.active)||
  Object.entries(s.active).some(([base,id])=>typeof id!=='string'||recordBase(id)!==base||!Object.hasOwn(s.records,id))))
  throw Error('Selezione dei confronti non valida.');
 for(const[key,d]of Object.entries(s.records)){if(!/^[A-Za-z0-9:_-]{1,80}$/.test(key)||!d||typeof d.name!=='string'||d.name.length>120||typeof d.modelStamp!=='string'||d.modelStamp.length>100||d.conditions!==undefined&&(typeof d.conditions!=='string'||d.conditions.length>500))throw Error('Dataset del confronto non valido.');if(d.presentation!==undefined&&(!d.presentation||typeof d.presentation!=='object'||Array.isArray(d.presentation)||JSON.stringify(d.presentation).length>16000))throw Error('Impostazioni del confronto non valide.');
 if(d.modelSnapshot!==undefined&&(typeof d.modelSnapshot!=='string'||d.modelSnapshot.length>450000))throw Error('Configurazione del confronto non valida.');
 const checked=parse(d.raw,d.format);
 const f=checked.format;
 if(f.target&&recordBase(key)!=='precision-rectifier:time:'+f.target||f.subtractColumn!==undefined&&recordBase(key)!=='bridge-rectifier:time')throw Error('Il nodo o il canale non appartiene a questo confronto.');
 if(d.instrument!==undefined&&JSON.stringify(checked.instrument)!==JSON.stringify(d.instrument))throw Error('Metadati dello strumento diversi dal CSV originale.');if(!(d.points===undefined&&storesRawOnly(key,f,d.raw))&&JSON.stringify(checked.points)!==JSON.stringify(d.points))throw Error('I punti non corrispondono al CSV e alle unità salvate.');}}
 return{parse,observedValue,validateStudy,recordBase,collections,limits,csvRows,instrumentRows,X,Y,currentKinds,xUnits,yUnits,channelLabel,channels,storesRawOnly};
});
