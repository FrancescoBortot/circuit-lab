/* Compare original observations with an explicit optional baseline correction. No fitting or extrapolation. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./free-model'),require('./lab-model'),require('./study-context'),require('./comparison-data'),require('./rc-analysis'));else root.ExperimentComparison=factory(root.FreeModel,root.LabModel,root.StudyContext,root.ComparisonData,root.RCAnalysis);})(typeof globalThis!=='undefined'?globalThis:this,function(F,L,C,D,R){
 'use strict';const wrap=x=>((x+180)%360+360)%360-180;
 const normalized=(residual,sigma)=>{
  if(residual===null||!(sigma>0))return null;
  const value=residual/sigma;return Number.isFinite(value)?value:null;
 };
 function interpolate(points,x,side){if(!points.length||x<points[0].x||x>points.at(-1).x)return null;let lo=0,hi=points.length;while(lo<hi){const m=(lo+hi)>>1;if(points[m].x<=x)lo=m+1;else hi=m;}let i=Math.max(0,lo-1);if(points[i].x===x){if(side==='left')while(i>0&&points[i-1].x===x)i--;return points[i].out;}const a=points[i],b=points[i+1];return b?a.out+(b.out-a.out)*(x-a.x)/(b.x-a.x):null;}
 function compare(doc,dataset){const d=D.parse(dataset.raw,dataset.format),kind=d.format.kind,currentCurve=D.currentKinds.includes(kind),free=doc.mode==='free',params=free?null:F.clone(doc.circuits[L.CATALOG.find(c=>c.id===doc.experiment).type]),model=free?F.clone(doc):L.circuit(doc),stamp=C.stamp(doc),warnings=[];let curve=[],theory,phase=()=>null,dcUnit='V',unit=currentCurve?'A':kind==='vtc'?'Vpp':kind==='bode'?d.format.yUnit:'V',target=d.format.target,paired=d.format.subtractColumn!==undefined;
 const {captureDrive,captureBench,captureBias}=d.format;
 if(d.format.captureObservationsOnly)throw Error('Acquisizione dei due ingressi. I dati sono disponibili nel grafico delle misure.');
 if(params?.type==='difference'&&captureDrive)params.bodeInput=captureDrive;
 if(params?.type==='rc'&&captureBench){
  const probe=captureBench==='probe';
  Object.assign(params,{instrument:captureBench,rg:50,scopeR:probe?1e7:1e6,scopeC:probe?12e-12:120e-12});
  if(params.bench){
   params.bench.mode='real';
   for(const channel of params.bench.channels)Object.assign(channel,{enabled:true,kind:probe?'probe10':'direct',coupling:'dc'});
  }
 }
 if(params?.type==='mos-iv'&&captureBias!==undefined){
  if(kind==='mosOutput')params.wave1.level=captureBias*(params.gateMeter?1+params.gateR/1e7:1);
  if(kind==='mosTransfer')params.drainBias=captureBias;
 }
 if(target&&params?.type!=='precision-rectifier'||paired&&params?.type!=='bridge-rectifier')throw Error('Canale di confronto non disponibile per questo circuito.');
 if(target)warnings.push('Confronto sul nodo '+D.channelLabel(d.format)+' rispetto a GND.');
 if(paired)warnings.push('Vᴮ − Vᴬ = CH2 − CH1 sulla stessa riga. Le tensioni originali di A e B sono conservate. L’eventuale u fornita deve riferirsi alla differenza e includere le correlazioni.');
 else if(kind==='time'&&params?.type==='bridge-rectifier')warnings.push('Il riferimento per il ponte è Vᴮ − Vᴬ.');

 if(kind==='bode'){
  const grid=F.frequencyGrid(free?model.settings:{fmin:params.fmin,fmax:params.fmax});
  const frequencies=[...new Set([...grid,...d.points.map(p=>p.x).filter(x=>x<=1e9)])].sort((a,b)=>a-b);
  const response=free?F.bode(model,{frequencies}):{data:L.bode(params,{frequencies})};
  if(free&&(response.unit==='Ω')!==(d.format.yUnit==='Ω'))throw Error('Le unità del modello AC e dei dati non coincidono (V/V oppure Ω).');
  const values=new Map(response.data.map(row=>[row.x,row]));
  theory=x=>{const h=values.get(x);return d.format.yUnit==='dB'?h?.db:h?.magnitude;};
  phase=x=>values.get(x)?.phase;
  curve=frequencies.filter(x=>x>=grid[0]&&x<=grid.at(-1)).map(x=>({x,out:theory(x),phase:phase(x)}));
  warnings.push('Piccolo segnale al punto di lavoro, con lo stesso riferimento AC del circuito.',...(response.warnings||[]));
 }
 else{if(kind==='time'){
  const duration=free?model.settings.duration:params.duration;
  const sampleTimes=[...new Set(d.points.filter(p=>p.x>=0&&p.x<=duration).map(p=>p.x))];
  // Arbitrary checkpoints can force tiny steps during diode/op-amp commutation.
  // The adaptive grid already resolves the transition and retains event sides.
  const options=sampleTimes.length>4000?{}:{sampleTimes};
  if(free)curve=F.simulate(model,options).data;
  else if(params.type==='precision-rectifier')curve=L.simulate(params);
  else curve=L.simulate(params,options);
  if(target)curve=curve.map(row=>({...row,out:row[target]}));
 }else if(kind==='dc'){if(!free)throw Error('La scansione DC richiede il circuito libero.');const scan=F.dcSweep(model);dcUnit=scan.xUnit;if((dcUnit==='A')!==['A','mA','µA'].includes(d.format.xUnit))throw Error('Unità della sorgente DC incompatibili: seleziona V oppure A come nel modello.');curve=scan.data.slice().sort((a,b)=>a.x-b.x);}else if(currentCurve){if(free||!L.semiconductor.is(params)||!L.analyses(params).some(([key])=>key===kind))throw Error('Apri l’esperienza guidata corrispondente alla caratteristica.');curve=L.semiconductor.analyze(params,kind).data;
 if(kind==='diodeIV')warnings.push('Corrente del diodo confrontata in ampere con interpolazione semilogaritmica.');}else if(kind==='charge'){if(free||!L.radiation.hasPre(params))throw Error('Il confronto in carica richiede un’esperienza con preamplificatore.');curve=L.charge(params);warnings.push('Qin nominale = |Vin|·T/Rin; dati di uscita come picco rispetto alla baseline.');}else{if(free)throw Error('Per il confronto VTC usa un’esperienza guidata.');curve=L.vtc({...params,sweepPoints:101});warnings.push('VTC in ampiezza a regime, interpolata su 101 ampiezze alla frequenza impostata.');}const reference=kind==='diodeIV'?curve.map(row=>({...row,out:Math.log(row.out)})):curve;theory=x=>{const y=interpolate(reference,x,d.format.side);return y===null?null:kind==='diodeIV'?Math.exp(y):y;};warnings.push('Confronto interpolato nel dominio calcolato; nessuna estrapolazione. Ai fronti esatti è usato il lato '+(d.format.side==='right'?'destro.':'sinistro.'));}
 const domain=curve.length?[curve[0].x,curve.at(-1).x]:null;
 const rows=d.points.map(p=>{
  const observed=D.observedValue(kind,p);
  const outside=domain&&(p.x<domain[0]||p.x>domain[1]),predicted=outside?null:theory(p.x),available=Number.isFinite(predicted);
  const phaseTheory=kind==='bode'&&!outside?phase(p.x):null;
  const phaseResidual=p.phase!==undefined&&Number.isFinite(phaseTheory)?wrap(p.phase-phaseTheory):null;
  const status=available?'confrontato':outside?'fuori intervallo':'modello non disponibile';
  return {...p,observed,theory:available?predicted:null,residual:available?observed-predicted:null,
   z:normalized(available?observed-predicted:null,p.sigma),phaseTheory:Number.isFinite(phaseTheory)?phaseTheory:null,phaseResidual,phaseZ:normalized(phaseResidual,p.phaseSigma),
   status,residualStatus:available?(p.sigma>0?(normalized(observed-predicted,p.sigma)===null?'scarto / u non rappresentabile':'normalizzato'):'u standard mancante o nulla'):status};
 }),valid=rows.filter(p=>p.residual!==null),standard=valid.length>0&&valid.every(p=>p.z!==null);
 const stats={compared:valid.length,outside:rows.length-valid.length,outOfDomain:rows.filter(p=>p.status==='fuori intervallo').length,
  missingUncertainty:valid.filter(p=>p.z===null).length,rms:valid.length?Math.sqrt(valid.reduce((s,p)=>s+p.residual**2,0)/valid.length):null,
  maxAbsolute:valid.length?valid.reduce((max,p)=>Math.max(max,Math.abs(p.residual)),0):null,
  chi2:standard&&d.format.independent?valid.reduce((s,p)=>s+p.z**2,0):null};

 if(kind==='charge'&&d.points.some(p=>p.baseline!==undefined))warnings.push('ΔV confrontata = massimo assoluto − baseline misurata, riga per riga. Le colonne originali sono conservate; l’eventuale u misura deve già includere l’incertezza della differenza e le correlazioni della baseline.');
 if(stats.outside){warnings.push(stats.outside+' punti conservati ma non confrontati.');if(kind==='vtc'&&curve.length)warnings.push('Intervallo del modello: '+L.format(curve[0].x,'Vpp')+'–'+L.format(curve.at(-1).x,'Vpp')+'. Verifica l’unità di X e l’ampiezza massima della scansione.');}if(!standard)warnings.push('Incertezze mancanti o nulle: nessun chi-quadro assegnato.');else if(!d.format.independent)warnings.push('Indipendenza non dichiarata: nessun chi-quadro assegnato.');warnings.push('Le incertezze indicate riguardano le misure; errori del modello e contributi comuni non sono inclusi. Nessun parametro è adattato ai dati.');return{kind,unit,domain,...(target||paired?{channel:D.channelLabel(d.format),paired}:{}),xUnit:currentCurve?'V':{time:'s',bode:'Hz',charge:'C',vtc:'Vpp',dc:dcUnit}[kind],modelStamp:stamp,previousModelChanged:Boolean(dataset.modelStamp&&dataset.modelStamp!==stamp),rows,curve:curve.map(p=>({x:p.x,out:Number.isFinite(p.out)?p.out:null,...(kind==='bode'?{phase:Number.isFinite(p.phase)?p.phase:null}:{})})),stats,warnings};
 }
 function csv(result){return R.csv([['x_'+result.xUnit,'misurato_'+result.unit,'modello_'+result.unit,'residuo_'+result.unit,'u_misura_'+result.unit,'residuo_normalizzato','fase_misurata_deg','fase_modello_deg','residuo_fase_deg','stato',...(result.paired?['CH1_A_V','CH2_B_V']:[]),...(result.kind==='charge'?['massimo_originale_V','baseline_misurata_V','picco_meno_baseline_V']:[]),...(result.kind==='bode'?['u_fase_deg','residuo_fase_normalizzato']:[])],...result.rows.map(p=>[p.x,p.observed??p.y,p.theory,p.residual,p.sigma??null,p.z,p.phase??null,p.phaseTheory,p.phaseResidual,p.status,...(result.paired?[p.ch1,p.ch2]:[]),...(result.kind==='charge'?[p.baseline===undefined?null:p.y,p.baseline??null,p.observed??p.y]:[]),...(result.kind==='bode'?[p.phaseSigma,p.phaseZ]:[])])]);}
 function report(result,dataset,doc,info){if(result.modelStamp!==C.stamp(doc))throw Error('Il modello è cambiato: ricalcola il confronto.');const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),number=v=>Number.isFinite(v)?v.toPrecision(12):'—',s=result.stats;
 const headers=['X / '+result.xUnit,'Misura / '+result.unit,'Modello / '+result.unit,'Misura − modello / '+result.unit,'u misura / '+result.unit,'Residuo / u','Fase misurata / °','Fase modello / °','Residuo fase / °','Stato',...(result.kind==='bode'?['u fase / °','Residuo di fase / u']:[]),...(result.paired?['CH1 · A (V)','CH2 · B (V)']:[]),...(result.kind==='charge'?['Massimo originale / V','Baseline misurata / V','ΔV = Vmax − baseline / V']:[])],table='<table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+result.rows.map(p=>'<tr>'+[p.x,p.observed??p.y,p.theory,p.residual,p.sigma,p.z,p.phase,p.phaseTheory,p.phaseResidual].map(v=>'<td>'+number(v)+'</td>').join('')+'<td>'+esc(p.residualStatus||p.status)+'</td>'+(result.kind==='bode'?[p.phaseSigma,p.phaseZ].map(v=>'<td>'+number(v)+'</td>').join(''):'')+(result.paired?[p.ch1,p.ch2].map(v=>'<td>'+number(v)+'</td>').join(''):'')+(result.kind==='charge'?[p.baseline===undefined?null:p.y,p.baseline,p.observed??p.y].map(v=>'<td>'+number(v)+'</td>').join(''):'')+'</tr>').join('')+'</tbody></table>';
 return'<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'+esc(dataset.name)+'</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:1400px;margin:32px auto;padding:0 20px;color:#20332e}table{border-collapse:collapse;font-size:12px;width:100%}th,td{border:1px solid #bccac3;padding:6px;text-align:right}th{background:#eef4ee}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}section{overflow:auto}@media print{body{margin:0}thead{display:table-header-group}tr{break-inside:avoid}}</style><h1>'+esc(dataset.name)+'</h1><p>Confronto '+esc(result.kind)+(result.channel?' · '+esc(result.channel):'')+' · tensione di uscita nel transitorio, rapporto AC nel Bode e ΔV = Vmax − baseline per la carica. Nessun parametro adattato.</p><p>'+esc(dataset.conditions||'Condizioni della misura non annotate.')+'</p><h2>Modello e ipotesi</h2><p>'+esc(info.title)+'</p><p>Incluso: '+esc(info.included.join('; '))+'. Escluso: '+esc(info.excluded.join('; '))+'. '+esc(info.notice)+'</p><h2>Risultati</h2><p>'+s.compared+' punti confrontati, '+s.outside+' fuori intervallo. RMS residui = '+number(s.rms)+' '+esc(result.unit)+'; scarto massimo = '+number(s.maxAbsolute)+' '+esc(result.unit)+(s.chi2===null?'; χ² non assegnato.':'; χ² = '+number(s.chi2)+'; nessun parametro stimato.')+'</p><p>'+esc(result.warnings.join(' '))+'</p><section>'+table+'</section><h2>Dati originali</h2><pre>'+esc(dataset.raw)+'</pre><h2>Interpretazione delle colonne</h2><pre>'+esc(JSON.stringify(dataset.format,null,2))+'</pre><h2>Progetto e parametri usati</h2><pre>'+esc(JSON.stringify(doc,null,2))+'</pre></html>';
 }
 function chartData(result){
  const residual=result.rows.map(row=>({x:row.x,observed:row.observed??row.y,residual:row.residual,sigma:row.sigma})).sort((a,b)=>a.x-b.x);
  const overlay=result.curve.map(row=>({x:row.x,prediction:row.out})).concat(residual).sort((a,b)=>a.x-b.x);
  return {overlay,residual};
 }
 return{compare,csv,interpolate,report,chartData,wrap};
});
