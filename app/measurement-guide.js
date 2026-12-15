/* The suggested probe connections refer to circuit terminals, never fixed breadboard coordinates. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./breadboard-model'),require('./breadboard-render'),require('./lab-capture-model'));
 else root.MeasurementGuide=factory(root.BreadboardModel,root.BreadboardRender,root.LabCaptureModel);
})(globalThis,function(B,R,A){
 'use strict';
 const point=(ref,label,role)=>({ref,label,role});
 const voltage=(id,title,red,redLabel,black='V1:n',blackLabel='GND',detail='')=>({
  id,title,mode:'Multimetro · V DC',units:'V',detail,
  points:[point(red,redLabel,'Rosso'),point(black,blackLabel,'COM')]
 });
 const current=(id,title,red,redLabel,black,blackLabel,detail)=>({
  id,title,mode:'Multimetro · A DC · in serie',units:'A',detail,
  points:[point(red,redLabel,'Rosso'),point(black,blackLabel,'COM')],series:true
 });
 const scope=(id,title,one,two,detail,labels=['IN','OUT'])=>({
  id,title,mode:'Oscilloscopio',detail,points:[point(one,labels[0],'CH1'),point(two,labels[1],'CH2'),point('V1:n','GND comune','Masse')]
 });
 const component=(part,parameter,unit)=>({
  id:'value-'+part,title:'Misura '+part,mode:'Multimetro · '+(unit==='Ω'?'resistenza':'capacità'),units:unit,parameter,
  detail:'Misura il componente prima di montarlo. Se è già montato, spegni l’alimentazione e scollega almeno un terminale.'+(unit==='F'?' Scarica il condensatore prima della misura.':''),
  points:[point(part+':a',part+' · terminale 1','Rosso'),point(part+':b',part+' · terminale 2','COM')]
 });
 const voltGround=(id,title,ref,label,detail='')=>voltage(id,title,ref,label,'V1:n','GND',detail);
 const simpleScope=(input='R1:a',output='U1:out')=>scope('waveforms','Visualizza ingresso e uscita',input,output,'Collega le clip di massa a GND.');
 const logicScope=(out)=>scope('logic-levels','Leggi i livelli logici','M1:g',out,'Usa la quadra 0–5 V. Leggi i livelli nei tratti stabili con l’oscilloscopio.');
 const modeCommon=(id,title,text,points)=>({id,title,mode:'Generatore e oscilloscopio',detail:text,points});
 const shaper=(type)=>[
  scope('shaper-steps',type==='shaper-buffer'?'Misura sullo shaper con o senza buffer':'Misura il gradino dello shaper','V1:p','@out',
   type==='shaper-buffer'?'CH2 segue OUT. Con il buffer collegalo a Uout. Senza buffer collegalo al nodo di Csh2.':'Leggi il massimo, il tempo al picco e il ritorno verso la baseline.')
 ];
 const chain=()=>[
  scope('preamp-shaper','Segui PRE → SHAPER','Upre:out','Csh2:a','CH1 legge l’uscita del preamplificatore, che entra nello shaper. CH2 legge il picco, l’undershoot e la tensione a 10 tempi di shaping.', ['PRE','SHAPER'])
 ];
 const compensate=()=>({
  id:'rpz',title:'Collega la compensazione Rpz',mode:'Montaggio · a tensioni spente',
  detail:'Collega Rpz in parallelo a Csh1, fra le due file evidenziate.',
  points:[point('Csh1:a','Csh1 · lato PRE','1'),point('Csh1:b','Csh1 · lato shaper','2')]
 });
 const bias=()=>voltGround('bias','Verifica il riferimento di bias','Vbias:p','Vbias','Misura il riferimento in continua prima della resistenza di bias.');
 const differential=[
  modeCommon('gain-a1','Misura A₁ · V₂ a massa','Porta V₂ a GND. Collega il generatore a V₁ e osserva V₁ e OUT.',
   [point('R1:a','V₁','AFG / CH1'),point('R3:a','V₂','A GND'),point('U1:out','OUT','CH2'),point('V1:n','GND','Masse')]),
  modeCommon('gain-a2','Misura A₂ · V₁ a massa','Porta V₁ a GND. Collega il generatore a V₂ e osserva V₂ e OUT.',
   [point('R1:a','V₁','A GND'),point('R3:a','V₂','AFG / CH1'),point('U1:out','OUT','CH2'),point('V1:n','GND','Masse')]),
  modeCommon('common','Misura il modo comune','Sdoppia l’uscita dello stesso generatore verso V₁ e V₂. CH1 legge il segnale comune, CH2 legge OUT.',
   [point('R1:a','V₁','AFG / CH1'),point('R3:a','V₂','Stesso AFG'),point('U1:out','OUT','CH2'),point('V1:n','GND','Masse')])
 ];
 const gates=(out)=>[
  scope('logic-inputs','Osserva i due ingressi','M1:g','M3:g','Tieni il trigger su CH1 (IN1) e individua gli intervalli corrispondenti ai quattro stati.',['IN1','IN2']),
  scope('logic-output','Sposta CH2 da IN2 a OUT','M1:g',out,'Lascia CH1 e il trigger su IN1. Sposta soltanto la punta di CH2 da IN2 a OUT.',['IN1','OUT'])
 ];
 const cmosGate=(out)=>[
  voltGround('supply','Controlla l’alimentazione del CD4007UB','VDD:p','VDD · pin 14','Verifica +5 V fra pin 14 e pin 7.'),
  voltGround('input-a','Verifica l’ingresso A','M1:g','A · pin 6'),
  voltGround('input-b','Verifica l’ingresso B','M3:g','B · pin 3'),
  voltGround('truth','Misura Y per 00, 01, 10 e 11',out,'Y','Usa il multimetro. Collega COM a GND e registra Y per ogni coppia di livelli A/B.')
 ];
 const plans={
  'half-adder':()=>[
   voltGround('supply','Controlla l’alimentazione','VDD:p','VDD · pin 14','Verifica +5 V fra pin 14 e pin 7.'),
   voltGround('carry','Misura il riporto C','M5:d','C · pin 12','Ripeti per A/B = 00, 01, 10 e 11.'),
   voltGround('sum','Misura la somma S','M3:d','S · pin 2–4','Ripeti per gli stessi quattro stati.'),
   voltGround('and','Controlla l’AND a diodi','M1:g','P · pin 6'),
   voltGround('or','Controlla l’OR a diodi','M4:s','Q · pin 1'),
   voltGround('inverted','Controlla il primo inverter','M1:d','C̅ · pin 8, 13, 10'),
   scope('adder-outputs','Visualizza riporto e somma','M5:d','M3:d','Applica le quadre 0–5 V. Usa 50 Hz su A e 100 Hz su B. Osserva C e S con le masse su GND.',['C · pin 12','S · pin 2–4'])
  ],
  'cmos-nor':()=>cmosGate('M1:d'),
  'cmos-nand':()=>cmosGate('M3:d'),
  'precision-rectifier':()=>[
   scope('main','Raddrizzamento · V₁ e OUT','R1a:a','U1:out','Sonde ×10. Usa 10 Vpp e 1 kHz e leggi i valori al centro di ciascuna semionda.',['V₁','OUT · U1']),
   scope('node-v2','Misura il nodo V₂','R1a:a','R2:a','Mantieni CH1 e il trigger su V₁. Sposta CH2 su V₂.',['V₁','V₂']),
   scope('aux','Misura l’uscita Vₒ′ di U2','R1a:a','U2:out','Sposta CH2 su U2 e confronta Vₒ′ con V₂ nelle due semionde.',['V₁','Vₒ′ · U2'])
  ],
  'bridge-rectifier':()=>[
   component('R1','R1','Ω'),
   scope('bridge-ab','Misura A e B e calcola CH2 − CH1','R1:a','R1:b','Collega entrambe le masse al ritorno del generatore. Usa CH2 − CH1 per Vᴮ − Vᴬ ai capi del carico flottante.',['A','B'])
  ],
  'common-source':p=>[
   ...['RD','RS','R1','R2'].map(id=>component(id,id,'Ω')),
   voltGround('bias-vdd','Punto di lavoro · Vᴅᴅ','VDD:p','VDD','Porta il segnale a zero e misura la tensione di alimentazione.'),
   voltGround('bias-g','Punto di lavoro · Vɢ','M3:g','Gate · pin 3','Lascia COM a massa.'),
   voltGround('bias-d','Punto di lavoro · Vᴅ','M3:d','Drain · pin 5','Ricava Iᴅ = (Vᴅᴅ − Vᴅ)/Rᴅ.'),
   voltGround('bias-s','Punto di lavoro · Vₛ','M3:s','Source · pin 4','Ricava Vɢₛ = Vɢ − Vₛ, Vᴅₛ = Vᴅ − Vₛ e verifica Iᴅ con Vₛ/Rₛ.'),
   scope('gain','Misura guadagno e inversione',p.inputResistor?'Ri:a':'C1:a','C2:b','Usa 100–200 mVpp a circa 10 kHz. Collega CH2 dopo C₂ e confronta fase e Vpp.'),
   ...(p.inputResistor?[scope('rin','Misura a monte e a valle di Rᵢ','Ri:a','C1:a','Usa sonde ×10 e la stessa impostazione del generatore. Dopo la misura rimuovi Rᵢ.',['Prima di Rᵢ','Dopo Rᵢ'])]:[]),
   ...(p.externalLoad?[scope('rout','Ripeti la misura di OUT con Rᴸ','C1:a','C2:b','Confronta OUT con la lettura senza carico mantenendo lo stesso ingresso. Dopo la misura rimuovi Rᴸ.')]:[])
  ],
  rc:()=>[
   component('R1','R','Ω'),component('C1','C','F'),
   scope('direct','Scarica con cavi diretti','R1:a','C1:a','Collega CH1 direttamente a IN e CH2 a OUT. Misura il tempo di discesa a 1/e.'),
   scope('probe','Scarica con sonde ×10','R1:a','C1:a','Collega le sonde ×10 agli stessi nodi e confronta il tempo di scarica.')
  ],
  inverting:()=>[component('R1','R1','Ω'),component('Rf','Rf','Ω'),simpleScope()],
  derivative:()=>[component('C1','C1','F'),simpleScope()],
  difference:()=>[component('R3','R3','Ω'),component('R4','R4','Ω'),...differential],
  preamp:()=>[
   component('Rin','Rin','Ω'),component('Rfpre','Rfpre','Ω'),component('Cfpre','Cfpre','F'),
   scope('pulse','Misura l’impulso sul preamplificatore','Rin:a','Upre:out','Leggi con CH1 l’ampiezza effettiva in ingresso. Con CH2 misura il picco rispetto alla baseline.',['IN del preamplificatore','PRE'])
  ],
  shaper:()=>[component('Rsh1','Rsh1','Ω'),component('Csh1','Csh1','F'),component('Rsh2','Rsh2','Ω'),component('Csh2','Csh2','F'),...shaper('shaper')],
  'shaper-buffer':()=>shaper('shaper-buffer'),
  'preamp-shaper':()=>chain(),
  'pz-shaper':()=>[compensate(),...chain()],
  noninverting:p=>[simpleScope('V1:p','Ufinal:out'),...(p.biasEnabled?[bias()]:[])],
  'detector-chain':p=>[...(p.pzEnabled?[compensate()]:[]),...chain(),
   scope('shaper-out','Segui SHAPER → OUT','Csh2:a','Ufinal:out','Confronta il picco dello shaper e quello in uscita dallo stadio finale rispetto alle rispettive baseline.',['SHAPER','OUT']),
   ...(p.biasEnabled?[bias()]:[])],
  'diode-iv':()=>[
   voltage('diode-v','Tensione ai capi del diodo Vᴅ','D1:a','Anodo','D1:b','Catodo','Collega il voltmetro in parallelo al diodo.'),
   current('diode-i','Corrente nella maglia Iᴅ','V1:p','Lato + alimentatore','R1:a','Lato R₁',
    'A tensione spenta, interrompi il ramo tra il + dell’alimentatore e R₁. Con il voltmetro sul diodo, qui l’amperometro legge anche la corrente assorbita dal voltmetro.')
  ],
  'half-wave':()=>[
   voltGround('mean-in','Tensione media in ingresso','D1:a','IN'),voltGround('mean-out','Tensione media in uscita','D1:b','OUT'),
   simpleScope('D1:a','D1:b')
  ],
  'half-wave-rc':()=>[
   voltGround('mean-out','Componente continua dopo il filtro','D1:b','OUT'),
   scope('ripple','Misura il ripple','D1:a','D1:b','CH2 legge il ripple ai capi del condensatore. Usa la stessa posizione anche con Rᴸ e quando passi a 1 kHz.')
  ],
  'mos-iv':()=>[
   voltage('vds','Tensione drain–source Vᴅₛ','M1:d','Drain · pin 8','M1:s','Source · pin 7'),
   current('id','Corrente di drain Iᴅ','VDD:p','Lato + dell’alimentatore di drain','M1:d','Lato drain · pin 8',
    'A tensione spenta, apri il ramo di alimentazione del drain. Se il voltmetro resta sul drain, la lettura include anche la sua corrente.'),
   current('id-loaded','Corrente di drain con voltmetro al gate','VDD:p','Lato + dell’alimentatore di drain','M1:d','Lato drain · pin 8',
    'Usa lo stesso collegamento di corrente del punto Q e misura con il voltmetro al gate.'),
   voltage('gate-before','Tensione a monte di R₁','RG:a','R₁ · lato generatore','M1:s','Source · pin 7','Annota anche la corrente di drain a questa posizione.'),
   voltage('gate-after','Tensione gate–source Vɢₛ','M1:g','Gate · pin 6','M1:s','Source · pin 7','Sposta solo il rosso a valle di R₁. Il voltmetro da 10 MΩ carica il gate. Confronta anche Iᴅ.')
  ],
  'mos-amplifier':()=>[
   voltage('q-gate','Punto di lavoro · Vɢₛ','M1:g','Gate · pin 6','M1:s','Source · pin 7','Controlla la polarizzazione prima di attivare la sinusoide.'),
   voltGround('q-supply','Punto di lavoro · Vᴅᴅ','RD:a','Vᴅᴅ · sopra Rᴅ','Misura Vᴅᴅ e la tensione al drain. Ricava Iᴅ = (Vᴅᴅ − Vᴅ) / Rᴅ.'),
   voltage('q-drain','Punto di lavoro · Vᴅₛ','M1:d','Drain · pin 8 · prima di C₂','M1:s','Source · pin 7','Ricava Iᴅ da (Vᴅᴅ − Vᴅ) / Rᴅ usando le letture in continua.'),
   scope('amp-out','Misura le ampiezze picco-picco','C1:a','C2:b','CH2 va dopo C₂. Parti con 100 mVpp a 3 kHz.')
  ],
  'nmos-inverter':()=>[logicScope('M1:d')],
  'cmos-inverter':()=>[logicScope('M1:d')],
  'nmos-nor':()=>gates('M1:d'),
  'nmos-nand':()=>gates('M3:d')
 };
 function forCircuit(params){return plans[params.type]?.(params)||[];}
 const inputProbes=['CH1','Masse'],outputProbes=['CH2','Masse'];
 // The acquisition rows guidedStep the same terminals as the probe guide. Variants
 // describe the displayed test circuit, independently of the active simulator.
 const guidedStep=(step,field=null,title,detail,roles,view)=>({step,field,title,detail,roles,view});
 const captureStep=(definition,field=null,view)=>({definition,field,view});
 const parts=(offset,...ids)=>ids.map((id,i)=>captureStep(component(id,id,id.startsWith('C')?'F':'Ω'),offset+i));
 const instruction=(field,title,mode,detail,points=[],view)=>captureStep({title,mode,detail,points},field,view);
 const supplies=(part,view)=>[['V+',8],['V−',4]].map(([label,pin],i)=>instruction(i,'Alimentazione '+label,'Multimetro · V DC',
  'Misura il pin '+pin+' del TL082 rispetto a GND. Lo schema evidenzia l’operazionale perché i pin di alimentazione non sono disegnati.',
  [{part,role:'Zona',label:'TL082 · pin '+pin},point('V1:n','GND comune','COM')],view));
 const cable=field=>instruction(field,'Capacità dei cavi','Multimetro · Capacità',
  'Scollega il cavo da entrambe le estremità. Misura tra il conduttore centrale e la schermatura.');
 const dc=(field,title,ref,label,detail,ground='V1:n',groundLabel='GND',view)=>
  captureStep(voltage('',title,ref,label,ground,groundLabel,detail),field,view);
 const trace=(title,detail,view)=>captureStep(scope('',title,'@in','@out',detail),null,view);
 const scopeReading=(field,title,detail,role,view,input='@in',out='@out',labels=['IN','OUT'])=>{
  const step=scope('',title,input,out,detail,labels);
  if(role)step.points=step.points.filter(probe=>probe.role===role||probe.role==='Masse');
  return captureStep(step,field,view);
 };
 const schematicVariant=(parameters={},analysis)=>({parameters,analysis});
 const sweep=(variant=schematicVariant({},'bode'))=>[trace('Risposta in frequenza',
  'Applica una sinusoide a IN. Per ogni frequenza registra Vpp su CH1 e CH2. Se misuri la fase, usa CH1 come riferimento.',variant)];
 const transfer=(variant=schematicVariant({},'vtc'))=>[trace('Caratteristica ingresso–uscita',
  'Mantieni fissa la frequenza e varia l’ampiezza d’ingresso. Per ogni riga registra Vpp IN su CH1 e Vpp OUT su CH2.',variant)];
 const cutoff=(detail,variant=schematicVariant({},'bode'))=>[
  scopeReading(2,'Frequenza di taglio',detail,null,variant),
  scopeReading(0,'Vpp ingresso','Alla frequenza di taglio leggi Vpp su CH1, al nodo IN.','CH1',variant),
  scopeReading(1,'Vpp uscita','Alla stessa frequenza leggi Vpp su CH2, al nodo OUT.','CH2',variant)
 ];
 const lowPass=()=>cutoff('Varia la frequenza e cerca il punto a −3 dB rispetto al guadagno in banda passante.');
 const highPass=()=>cutoff('Cerca sul lato a bassa frequenza il punto a −3 dB rispetto al guadagno in alta frequenza.');
 const scopeIn=(field,title='Vpp ingresso',view)=>scopeReading(field,title,'Leggi Vpp su CH1 al nodo IN. Collega la massa al riferimento comune.','CH1',view);
 const frequency=(field,view)=>scopeReading(field,'Frequenza','Leggi la frequenza sul canale d’ingresso, oppure misurane il periodo e calcola 1/T.','CH1',view);
 const pulseWidth=(field,variant)=>scopeReading(field,'Durata impulso','Misura con i cursori di CH1 l’intervallo fra i due fronti, alla stessa frazione dell’ampiezza.','CH1',variant);
 const peak=(field,title,variant,out='@out',label='OUT')=>scopeReading(field,title,
  'Su CH2 leggi l’escursione del picco rispetto al livello prima del fronte.','CH2',variant,'@in',out,['IN',label]);
 const peakTime=(field,title,variant,input='@in',out='@out',labels=['IN','OUT'])=>scopeReading(field,title,
  'Misura il tempo dal fronte su CH1 al picco su CH2, nella stessa acquisizione.',null,variant,input,out,labels);
 const pulseTrace=(title,variant)=>trace(title,'Usa il fronte di CH1 come riferimento. Registra il tempo e la tensione di CH2 su OUT.',variant);
 const shapeReadings=(start,variant,input='@in',out='@out',labels=['IN','OUT'])=>[
  scopeReading(start,'Picco Vsh','Su CH2 leggi il massimo rispetto alla baseline.','CH2',variant,input,out,labels),
  peakTime(start+1,'Tempo al picco',variant,input,out,labels),
  scopeReading(start+2,'Undershoot','Su CH2 leggi il minimo dopo il picco rispetto alla baseline.','CH2',variant,input,out,labels),
  scopeReading(start+3,'Vsh a 10 τ','Su CH2 leggi Vsh a 10 τ dal fronte su CH1 e confronta il valore con la baseline.',null,variant,input,out,labels)
 ];
 const shaperParts=()=>[...supplies('Ubuf'),...parts(2,'Rsh1','Rsh2','Csh1','Csh2'),cable(6)];
 const cursorSteps=id=>[
  guidedStep(id,0,'Vpp ingresso','Leggi Vpp su CH1, al nodo IN.',inputProbes),
  guidedStep(id,1,'Vpp uscita','Leggi Vpp su CH2, al nodo OUT.',outputProbes),
  guidedStep(id,2,'τ al cursore','Su CH2 misura il tempo dall’inizio della scarica fino a 1/e dell’escursione rispetto al livello finale.',outputProbes)
 ];
 const shaperBank=[
  guidedStep('shaper-steps',7,'Ingresso a gradino','Con CH1 su IN e massa a GND, misura la differenza tra il livello alto e quello basso.',inputProbes),
  ...shaperParts(),
  guidedStep('shaper-steps',8,'Picco Vsh','Su CH2 leggi il massimo dell’impulso. Usa il livello precedente al fronte come baseline.',outputProbes),
  guidedStep('shaper-steps',9,'Tempo al picco','Misura il tempo dal fronte su CH1 al massimo su CH2. Usa la stessa acquisizione per entrambi i cursori.'),
  guidedStep('shaper-steps',10,'Undershoot','Su CH2 leggi il minimo dopo il picco e confrontalo con la baseline.',outputProbes),
  guidedStep('shaper-steps',11,'Vsh a 10 τ','Su CH2 leggi Vsh a 10 τ dal fronte d’ingresso e confronta il valore con la baseline.')
 ];
 const chargeGuide=label=>[trace('Linearità in carica',
  'Leggi con CH1 l’ampiezza e la durata dell’impulso. Su CH2 misura il picco di '+label+' rispetto alla baseline e registra un punto per ogni durata.')];
 const halfWaveDC=(field,variant)=>dc(field,'Componente continua','D1:b','OUT','Misura in continua fra OUT e GND.',undefined,undefined,variant);
 const ripple=(field,variant)=>scopeReading(field,'Ripple picco-picco','Leggi su CH2 l’escursione picco-picco dell’uscita a regime.','CH2',variant);
 const loadedFilter=schematicVariant({externalLoad:true});
 const unloadedFilter=schematicVariant({externalLoad:false});
 const filterBank=loaded=>{
  const variant=loaded?loadedFilter:unloadedFilter;
  return [frequency(0,variant),...(loaded?[captureStep(component('RL','RL','Ω'),1,variant)]:[]),
   halfWaveDC(loaded?2:1,variant),ripple(loaded?3:2,variant)];
 };
 const withBias=schematicVariant({biasEnabled:true}),withoutBias=schematicVariant({biasEnabled:false});
 const withBuffer=schematicVariant({outputBuffer:true}),withoutBuffer=schematicVariant({outputBuffer:false});
 const withPZ=schematicVariant({pzEnabled:true}),withoutPZ=schematicVariant({pzEnabled:false});
 const finalGain=(field,title,detail,variant)=>scopeReading(field,title,detail,null,variant);
 const diffStep=(id,title,drive,detail)=>[guidedStep(id,null,title,detail,null,schematicVariant({drive,bodeInput:drive},'vtc'))];
 const mosCurve=(transferCurve=false)=>[
  guidedStep(transferCurve?'gate-after':'vds',0,transferCurve?'Vɢₛ del MOSFET':'Vᴅₛ del MOSFET',transferCurve?
   'Mantieni fisso Vᴅₛ. Misura Vɢₛ fra gate e source a valle della resistenza di gate.':
   'Mantieni fisso Vɢₛ. Per ogni punto leggi Vᴅₛ fra drain e source.',null,schematicVariant({},transferCurve?'mosTransfer':'mosOutput')),
  guidedStep('id',1,'Corrente Iᴅ',undefined,null,schematicVariant({},transferCurve?'mosTransfer':'mosOutput'))
 ];
 const logicGuides=(output,{two=false,staticInputs=false,resistive=false}={})=>{
  const count=two?4:2;
  const bank=[dc(0,'Alimentazione','VDD:p','VDD','Misura la continua fra VDD e GND.')];
  if(staticInputs){
   bank.push(guidedStep('input-a',1,'Ingresso A al livello alto','Porta A al livello alto e misura A rispetto a GND.'),
    guidedStep('input-b',2,'Ingresso B al livello alto','Porta B al livello alto e misura B rispetto a GND.'));
  }else if(two){
   for(const [field,role,label] of [[1,'CH1','A'],[3,'CH2','B']]){
    const roles=[role,'Masse'];
    bank.push(guidedStep('logic-inputs',field,'Vpp ingresso '+label,'Leggi Vpp su '+role+' all’ingresso '+label+'.',roles),
     guidedStep('logic-inputs',field+1,'Frequenza '+label,'Leggi la frequenza di '+role+' all’ingresso '+label+'.',roles));
   }
  }else bank.push(scopeIn(1),frequency(2));
  if(resistive)bank.push(...parts(two?5:3,'RD'));
  const levels=Array.from({length:count},(_,field)=>{
   const bits=field.toString(2).padStart(two?2:1,'0'),state='OUT · '+bits;
   if(staticInputs)return guidedStep('truth',field,state,'Imposta A = '+bits[0]+' e B = '+bits[1]+'. Leggi Y in continua fra OUT e GND.');
   return scopeReading(field,state,'Leggi OUT sul tratto stabile in cui '+(two?'A/B = ':'IN = ')+bits+'.','CH2',undefined,'M1:g',output);
  });
  return {banco:bank,livelli:levels,tempo:two&&!staticInputs?
   [guidedStep('logic-output',null,'Traccia · IN1 e OUT','Registra IN1 su CH1 e OUT su CH2 usando la stessa base dei tempi.')]:
   [trace('Traccia di uscita','Registra IN su CH1 e OUT su CH2. Confronta i livelli nei tratti stabili.')],
   ...(two&&!staticInputs?{ingressi:[guidedStep('logic-inputs')]}:{})};
 };
 const diodeResistors=Array.from({length:4},(_,field)=>instruction(field,'Resistenza R'+(field+1),'Multimetro · Resistenza',
  'Misura questa resistenza isolata e a tensione spenta. Sullo schema R1 indica la posizione della resistenza di volta in volta montata.',
  component('R1','R1','Ω').points));
 const commonInput=(field,title,withRi)=>scopeReading(field,title,'Leggi Vpp a valle della posizione di Rᵢ, all’ingresso effettivo dell’amplificatore.','CH1',
  schematicVariant({inputResistor:withRi,externalLoad:false}),'C1:a','C2:b',['Ingresso amplificatore','OUT']);
 const commonBypass=bypass=>schematicVariant({bypass,inputResistor:false,externalLoad:false});
 const commonOutput=(field,title,withLoad)=>scopeReading(field,title,'Leggi Vpp su CH2 dopo C₂, con la stessa ampiezza d’ingresso nelle due prove.','CH2',
  schematicVariant({externalLoad:withLoad,inputResistor:false}));
 const semiconductorComp=field=>dc(field,'Corrente Iᴅ da Rₛ','RS:a','Sopra Rₛ',
  'Misura in continua la caduta ai capi di Rₛ. Dividila per il valore misurato di Rₛ per ricavare Iᴅ.','RS:b','GND');
 const precisionHalf=sign=>[
  guidedStep('main',0,'V₁','Su CH1 leggi V₁ al centro della semionda '+sign+'.',inputProbes),
  guidedStep('main',1,'OUT','Su CH2 leggi OUT allo stesso istante nella semionda '+sign+'.',outputProbes),
  guidedStep('node-v2',2,'V₂','Sposta CH2 su V₂ e leggi allo stesso istante nella semionda '+sign+'.'),
  guidedStep('aux',3,'Vₒ′','Sposta CH2 su Vₒ′ e leggi allo stesso istante nella semionda '+sign+'.')
 ];

 const capture={
  rc:{
   banco:[guidedStep('value-R1',0),guidedStep('value-C1',1),
    guidedStep('direct',2,'Ingresso Vpp','Collega CH1 a IN e la sua massa al riferimento comune. Leggi Vpp su CH1.',inputProbes)],
   'punti-bnc':cursorSteps('direct'),'punti-sonda':cursorSteps('probe'),
   bnc:[guidedStep('direct',null,'Scarica con cavi BNC','Collega CH1 a IN e CH2 a OUT. Registra tempo e tensione di CH2 durante la scarica.')],
   sonda:[guidedStep('probe',null,'Scarica con sonde ×10','Collega CH1 a IN e CH2 a OUT con le sonde ×10. Registra tempo e tensione di CH2.')],
   bode:sweep(),taglio:lowPass()
  },
  shaper:{
   banco:shaperBank,
   tempo:[guidedStep('shaper-steps',null,'Risposta al gradino','Usa il fronte di CH1 su IN come riferimento. Registra tempo e tensione su CH2, al nodo OUT.')],
   bode:[guidedStep('shaper-steps',null,'Risposta in frequenza','Applica una sinusoide a IN. Per ogni frequenza leggi Vpp su CH1 e CH2, con le masse a GND.')],
   taglio:[
    guidedStep('shaper-steps',2,'Frequenza caratteristica','Varia la frequenza e cerca il massimo di Vpp OUT / Vpp IN. Registra la frequenza corrispondente.'),
    guidedStep('shaper-steps',0,'Vpp ingresso','Alla frequenza caratteristica leggi Vpp su CH1, al nodo IN.',inputProbes),
    guidedStep('shaper-steps',1,'Vpp uscita','Alla stessa frequenza leggi Vpp su CH2, al nodo OUT.',outputProbes)
   ]
  },
  'bridge-rectifier':{
   banco:[...parts(0,'R1'),scopeReading(1,'Ingresso','Leggi Vpp fra il morsetto del generatore e il suo ritorno.','CH1',undefined,'V1:p'),
    scopeReading(2,'Frequenza','Leggi la frequenza di CH1 sul generatore.','CH1',undefined,'V1:p'),
    dc(3,'Vout DC','R1:b','B','Misura con un multimetro flottante ai capi di R1. Il rosso va su B e il COM su A.','R1:a','A'),
    guidedStep('bridge-ab',4,'Ripple','Con entrambe le masse al ritorno del generatore, leggi il picco-picco della traccia matematica CH2 − CH1.')],
   canali:[guidedStep('bridge-ab',null,'Tensioni ai nodi A e B',
    'CH1 su A e CH2 su B, con entrambe le masse al ritorno del generatore. Registra i due canali sulla stessa riga.')],
   differenza:[guidedStep('bridge-ab',null,'Tensione ai capi del carico',
    'CH1 su A e CH2 su B, con entrambe le masse al ritorno del generatore. Registra CH2 − CH1.')]
  },
  'mos-iv':{
   banco:[...parts(0,'RG'),guidedStep('gate-before',1,'Vɢₛ del punto Q · lato generatore'),guidedStep('gate-after',2,'Vɢₛ con voltmetro al gate'),
    guidedStep('vds',3,'Vᴅₛ a riposo'),guidedStep('id',4,'Iᴅ del punto Q'),guidedStep('id-loaded',5,'Iᴅ con voltmetro al gate','Annota a parte la corrente con il voltmetro collegato al gate.')],
   out1:mosCurve(),out2:mosCurve(),out3:mosCurve(),transfer:mosCurve(true)
  },
  'mos-amplifier':{
   banco:[...parts(0,'RD'),guidedStep('q-supply',1,'Vᴅᴅ a riposo','Misura in continua con il rosso sopra RD e il COM a massa.'),
    guidedStep('q-gate',2,'Vɢₛ a riposo'),guidedStep('q-drain',3,'Vᴅₛ a riposo','Rosso al drain e COM al source. Leggi la tensione in continua.'),
    dc(4,'Iᴅ a riposo','RD:a','Sopra RD','Misura in continua la caduta ai capi di RD e dividila per RD. Inserisci il risultato in Iᴅ.','RD:b','Drain'),
    frequency(5),...parts(6,'C1','C2')],
   vtc:transfer(),tempo:[pulseTrace('Traccia in zona lineare')],
   distorta:[trace('Traccia con distorsione','Aumenta l’ampiezza su CH1 e osserva la deformazione di OUT su CH2. Registra entrambe le impostazioni.')],bode:sweep()
  },
  inverting:{
   banco:[...supplies('U1'),...parts(2,'R1','Rf'),scopeIn(4,'Ingresso a 1 Vpp'),
    scopeReading(5,'Uscita a 1 Vpp','Con ingresso a 1 Vpp leggi Vpp OUT su CH2.','CH2'),
    scopeReading(6,'Uscita a 10 Vpp','Con ingresso a 10 Vpp leggi Vpp OUT e osserva l’eventuale saturazione.','CH2'),
    scopeIn(7,'Ingresso a 10 Vpp')],
   tempo:[trace('Verifica a 1 Vpp','Applica una sinusoide da 1 Vpp a IN. Registra CH1 su IN e CH2 su OUT, con masse a GND.')],
   saturazione:[trace('Saturazione a 10 Vpp','Porta l’ingresso a 10 Vpp. Su CH2 osserva i limiti dell’uscita e registra una traccia con entrambi i segnali.')],
   vtc:transfer(),bode:sweep(),taglio:lowPass()
  },
  bandwidth:{banco:[...supplies('U1'),...parts(2,'R1','Rf')],vtc:transfer(),bode:sweep(),taglio:lowPass()},
  derivative:{
   banco:[...supplies('U1'),...parts(2,'R1','Rf','C1'),scopeIn(5)],
   tempo:[trace('Risposta alla triangolare','Applica la triangolare a IN. Confronta CH1 con l’uscita invertente su CH2 e registra il transitorio.')],
   bode:sweep(),taglio:highPass()
  },
  difference:{
   banco:[...supplies('U1'),...parts(2,'R1','Rf','R3','R4')],
   a1:diffStep('gain-a1','Ingresso invertente A₁','v1','Tieni V₂ a GND. Varia Vpp su V₁ e registra nella stessa riga Vpp di V₁ e di OUT.'),
   a2:diffStep('gain-a2','Ingresso non invertente A₂','v2','Tieni V₁ a GND. Varia Vpp su V₂ e registra nella stessa riga Vpp di V₂ e di OUT.'),
   comune:diffStep('common','Modo comune','common','Porta lo stesso segnale su V₁ e V₂. Registra l’ampiezza comune su CH1 e quella di OUT su CH2.'),
   tempo:[guidedStep('gain-a1',null,undefined,undefined,null,schematicVariant({drive:'v1'},'time')),
    guidedStep('gain-a2',null,undefined,undefined,null,schematicVariant({drive:'v2'},'time')),
    guidedStep('common',null,undefined,undefined,null,schematicVariant({drive:'common'},'time'))]
  },
  preamp:{
   banco:[...supplies('Upre'),...parts(2,'Rin','Rfpre','Cfpre'),cable(5),
    scopeReading(6,'Ampiezza impulso','Su CH1 misura l’escursione dell’impulso d’ingresso rispetto al livello di riposo.','CH1'),frequency(7),pulseWidth(8)],
   impulso:[
    scopeReading(0,'Baseline PRE','Su CH2 leggi il livello appena prima dell’arrivo dell’impulso.','CH2'),
    peak(1,'Picco PRE'),
    scopeReading(2,'Costante di scarica','Su CH2 misura dal picco fino al punto a 1/e dell’escursione rispetto alla baseline.','CH2')],
   tempo:[pulseTrace('Transitorio PRE')],charge:chargeGuide('PRE'),bode:sweep(),taglio:lowPass()
  },
  'shaper-buffer':{
   banco:shaperParts(),
   picchi:[peak(0,'Picco con buffer',withBuffer),peakTime(1,'Tempo con buffer',withBuffer),
    peak(2,'Picco senza buffer',withoutBuffer),peakTime(3,'Tempo senza buffer',withoutBuffer)],
   buffer:[pulseTrace('Uscita con buffer',withBuffer)],senza:[pulseTrace('Uscita senza buffer',withoutBuffer)],
   bode:sweep(schematicVariant({outputBuffer:true},'bode')),'bode-senza':sweep(schematicVariant({outputBuffer:false},'bode'))
  },
  'preamp-shaper':{
   banco:[...shaperParts(),peak(7,'Picco PRE',undefined,'Upre:out','PRE'),
    ...shapeReadings(8,undefined,'Upre:out','Csh2:a',['PRE','SHAPER'])],
   tempo:[guidedStep('preamp-shaper',null,'Traccia SHAPER',
    'Usa il fronte su PRE come riferimento e registra su CH2 la risposta SHAPER fino al rientro verso la baseline.')],bode:sweep()
  },
  'pz-shaper':{
   banco:[...shaperParts(),captureStep(component('Rpz','Rpz','Ω'),7,withPZ),peak(8,'Picco PRE',undefined,'Upre:out','PRE'),
    ...shapeReadings(9,undefined,'Upre:out','Csh2:a',['PRE','SHAPER']),
    instruction(13,'Rpz calcolata','Calcolo','Calcola Rpz = Rf pre · Cf pre / Csh1 usando i componenti misurati.',component('Rpz','Rpz','Ω').points,withPZ)],
   comp:[guidedStep('preamp-shaper',null,'Risposta con compensazione','Registra SHAPER con Rpz montata e osserva il rientro verso la baseline.',null,withPZ)],
   senza:[guidedStep('preamp-shaper',null,'Risposta senza compensazione','Ripeti la lettura SHAPER con Rpz rimossa e osserva l’undershoot.',null,withoutPZ)],
   rapido:[...parts(0,'Rsh1','Rsh2'),...shapeReadings(2,undefined,'Upre:out','Csh2:a',['PRE','SHAPER'])],
   'tempo-rapido':[guidedStep('preamp-shaper',null,'Traccia shaping rapido',
    'Con le nuove resistenze registra PRE e SHAPER. Scegli una base dei tempi che mostri l’intero impulso.')],bode:sweep()
  },
  noninverting:{
   banco:[...parts(0,'Ri','Rgain'),captureStep(component('Rbias','Rbias','Ω'),2,withBias),pulseWidth(3,withBias),scopeIn(4,'Ampiezza ingresso',withBias),
    peak(5,'Picco OUT',withBias),
    dc(6,'Bias di uscita','Ufinal:out','OUT','Leggi la tensione continua di OUT prima dell’impulso.',undefined,undefined,withBias),
    scopeReading(7,'Picco SHAPER','Leggi su CH1 il picco all’ingresso dello stadio finale, misurato rispetto al livello di riposo.','CH1',withBias),
    finalGain(8,'Guadagno richiesto','Dividi l’escursione di uscita desiderata per il picco SHAPER misurato all’ingresso.',withBias),
    finalGain(9,'Guadagno misurato','Dividi l’escursione su CH2 per quella su CH1. Per ciascun picco sottrai la sua baseline.',withBias)],
   'senza-bias':[...parts(0,'Ri'),
    captureStep({...component('Rgain','Rgain','Ω'),title:'Rf · Rgain nello schema'},1,withoutBias),scopeReading(2,'Picco SHAPER','Leggi il picco sulla traccia CH1, rispetto alla baseline.','CH1',withoutBias),
    peak(3,'Picco OUT',withoutBias),finalGain(4,'Guadagno misurato','Dividi il picco su CH2 per il picco su CH1, entrambi rispetto alla baseline.',withoutBias)],
   tempo:[pulseTrace('Traccia con bias',withBias)],'traccia-senza':[pulseTrace('Traccia senza bias',withoutBias)],
   vtc:transfer(),bode:sweep(),taglio:lowPass()
  },
  'detector-chain':{
   banco:[...parts(0,'Ri','Rgain'),captureStep(component('Rbias','Rbias','Ω'),2,withBias),pulseWidth(3),scopeIn(4,'Ampiezza ingresso'),peak(5,'Picco OUT'),
    dc(6,'Bias di uscita','Ufinal:out','OUT','Leggi la tensione continua di OUT prima dell’impulso.'),
    peak(7,'Picco PRE',undefined,'Upre:out','PRE'),peak(8,'Picco SHAPER',undefined,'Csh2:a','SHAPER')],
   tempo:[pulseTrace('Risposta della catena')],charge:chargeGuide('OUT'),bode:sweep(),
   taglio:[
    scopeReading(2,'Banda misurata','Trova le due frequenze a −3 dB rispetto al massimo del modulo e sottrai la minore dalla maggiore.',null,schematicVariant({},'bode')),
    scopeReading(0,'Vpp ingresso','Leggi Vpp su CH1 alla frequenza limite che stai annotando.','CH1',schematicVariant({},'bode')),
    scopeReading(1,'Vpp uscita','Leggi Vpp su CH2 alla stessa frequenza limite.','CH2',schematicVariant({},'bode'))
   ]
  },
  'diode-iv':{banco:diodeResistors,iv:[guidedStep('diode-v',0),guidedStep('diode-i',1)]},
  'half-wave':{
   banco:[...parts(0,'R1'),scopeIn(1),frequency(2),halfWaveDC(3),ripple(4),
    scopeReading(5,'Tensione di soglia','All’inizio della conduzione leggi su entrambe le tracce allo stesso istante. Calcola la caduta del diodo come CH1 − CH2.'),
    scopeReading(6,'Uscita in AC','Collega CH2 a OUT e seleziona l’accoppiamento AC per isolare la componente variabile.','CH2'),guidedStep('mean-in',7)],
   tempo:[pulseTrace('Raddrizzamento a semionda')]
  },
  'half-wave-rc':{
   banco:[...parts(0,'R1'),scopeIn(1),frequency(2),halfWaveDC(3),ripple(4),...parts(5,'C1'),captureStep(component('RL','RL','Ω'),6,loadedFilter)],
   montaggio:[...parts(0,'R1','C1'),scopeIn(2)],
   'no-load':filterBank(false),load:filterBank(true),fast:filterBank(true),
   tempo:[pulseTrace('Traccia senza carico esterno',unloadedFilter)],carico:[pulseTrace('Traccia con carico esterno',loadedFilter)],
   'tempo-fast':[trace('Traccia con carico a 1 kHz','Imposta 1 kHz e mantieni il carico RL. Su CH2 misura il ripple a regime.',loadedFilter)]
  },
  'nmos-inverter':logicGuides('M1:d',{resistive:true}),
  'nmos-nor':logicGuides('M1:d',{two:true,resistive:true}),
  'nmos-nand':logicGuides('M3:d',{two:true,resistive:true}),
  'cmos-inverter':logicGuides('M1:d'),
  'cmos-nor':logicGuides('M1:d',{two:true,staticInputs:true}),
  'cmos-nand':logicGuides('M3:d',{two:true,staticInputs:true}),
  'precision-rectifier':{
   banco:[...parts(0,'R1a','R1b','R1c','R1d','R2'),
    guidedStep('main',5,'Ingresso V₁','Misura Vpp di V₁ su CH1.',inputProbes),
    guidedStep('main',6,'Frequenza ingresso','Leggi la frequenza della sinusoide su CH1.',inputProbes)],
   positiva:precisionHalf('positiva'),negativa:precisionHalf('negativa'),
   out:[guidedStep('main')],v2:[guidedStep('node-v2')],aux:[guidedStep('aux')]
  },
  'common-source':{
   banco:[...parts(0,'RD','RS','R1','R2'),guidedStep('bias-vdd',4),guidedStep('bias-g',5),guidedStep('bias-d',6),guidedStep('bias-s',7),
    semiconductorComp(8),...parts(9,'C1','C2'),captureStep(component('C3','C3','F'),11,schematicVariant({bypass:true}))],
   bypass:[frequency(0,commonBypass(true)),scopeIn(1,'Vin con bypass',commonBypass(true)),
    scopeReading(2,'Vpp OUT con bypass','Leggi Vpp su CH2 dopo C₂.','CH2',commonBypass(true)),
    scopeIn(3,'Vin senza bypass',commonBypass(false)),
    scopeReading(4,'Vpp OUT senza bypass','Leggi Vpp su CH2 dopo C₂.','CH2',commonBypass(false))],
   rin:[captureStep(component('Ri','Ri','Ω'),0,schematicVariant({inputResistor:true})),commonInput(1,'Ingresso senza Rᵢ',false),commonInput(2,'Ingresso con Rᵢ',true)],
   rout:[captureStep(component('RL','RL','Ω'),0,schematicVariant({externalLoad:true})),commonOutput(1,'Uscita senza carico',false),commonOutput(2,'Uscita con carico',true)],
   tempo:[guidedStep('gain')],vtc:transfer(),bode:sweep()
  },
  'half-adder':{
   banco:[guidedStep('supply',0,'Alimentazione VDD'),...parts(1,'RPU','RPD','RSpd')],
   livelli:Array.from({length:8},(_,field)=>{
    const state=Math.floor(field/2).toString(2).padStart(2,'0'),carry=field%2===1;
    return guidedStep(carry?'carry':'sum',field,(carry?'Riporto C':'Somma S')+' · '+state,
     'Imposta A = '+state[0]+' e B = '+state[1]+'. Misura '+(carry?'C':'S')+' rispetto a GND.');
   }),
   tempo:[guidedStep('adder-outputs',null,'Somma S nel tempo','Registra su CH2 la somma S. Usa C su CH1 come riferimento e tieni le masse a GND.')]
  }
 };
 function forCapture(experiment,section,params){
  const entries=capture[experiment]?.[section];
  if(!entries)return [];
  const steps=new Map(forCircuit(params).map(step=>[step.id,step]));
  return entries.flatMap(({step:id,definition,field,title,detail,roles,view:variant})=>{
   const step=definition||steps.get(id);
   return step?[{...step,field,view:variant,title:title??step.title,detail:detail??step.detail,
    points:roles?step.points.filter(point=>roles.includes(point.role)):step.points}]:[];
  });
 }
 function captureLinks(experiment,params,preset,diodeRanges=[]){
  const fast=experiment==='pz-shaper'&&preset==='fast';
  const diodeIndex=diodeRanges.findIndex(range=>range.key===preset);
  const diodeField=diodeIndex<0?-1:diodeRanges.length-1-diodeIndex;
  return A.sections(experiment).filter(section=>!section.legacy).flatMap(section=>
   forCapture(experiment,section.id,params).map(step=>{
    const row=step.field;
    let parameter=step.parameter==='RG'?'gateR':step.parameter;
    if(experiment==='diode-iv'&&section.id==='banco'&&row===diodeField){
     parameter='R1';
     step={...step,id:'value-R1',parameter,units:'Ω'};
    }
    if(section.id==='banco'&&step.units==='V'&&(step.points[0]?.ref==='VDD:p'||step.id==='q-supply')){
     parameter='VDD';
     if(!step.id)step={...step,id:'value-VDD',parameter};
    }
    if(experiment==='pz-shaper'&&['Rsh1','Rsh2'].includes(parameter)&&fast!==(section.id==='rapido'))parameter=undefined;
    if(experiment==='noninverting'&&['Ri','Rgain'].includes(parameter)&&Boolean(params.biasEnabled)!==(section.id==='banco'))parameter=undefined;
    return {section,step,row,parameter:section.fields&&Number.isInteger(row)&&Number.isFinite(params[parameter])?parameter:undefined};
   }));
 }
 function captureTarget(links,step){
  const samePoints=match=>match.step.points.length>0&&match.step.points.length===step.points.length&&
   match.step.points.every((point,i)=>point.role===step.points[i].role&&point.ref===step.points[i].ref);
  const matches=links.filter(link=>(link.step.id&&link.step.id===step.id)||samePoints(link));
  const equivalent=matches.filter(link=>link.section.fields&&Number.isInteger(link.row)&&
   (link.parameter&&step.parameter||step.units&&link.step.units===step.units&&samePoints(link)));
  const exact=equivalent.filter(link=>link.parameter||!step.parameter&&link.step.id===step.id);
  if(exact.length===1)return exact[0];
  if(equivalent.length===1&&!step.parameter)return equivalent[0];
  const first=(exact.length?exact:matches)[0];
  return first?{section:first.section}:null;
 }
 function captureContext(doc,type,step){
  if(!step.view)return doc;
  return {...doc,analysis:step.view.analysis??doc.analysis,
   circuits:{...doc.circuits,[type]:{...doc.circuits[type],...step.view.parameters}}};
 }
 function boardPoints(model,step){
  if(!model||model.empty)return null;
  const geometry=R.geometry(model),occupied=new Set(model.occupied);
  const strip=hole=>model.groups.find(group=>group.includes(hole));
  const probe=hole=>strip(hole)?.find(candidate=>!occupied.has(candidate))||null;
  const resolve=ref=>ref==='@out'?model.doc.probes.output:ref;
  if(step.series){
   const [from,to]=step.points.map(p=>resolve(p.ref));
   const terminals=B.terminalList(model);
   const end=ref=>terminals.find(t=>t.ref===ref||t.schematicRef===ref);
   const a=end(from),b=end(to);
   if(!a||!b)return null;
   const trace=B.trace(model,a.ref,b.ref);
   const insertion=trace?.segments.find(segment=>segment.kind==='wire');
   const cables=model.connections||R.connections(model);
   const cable=insertion?cables.find(c=>c.kind==='wire'&&c.id===insertion.id):cables.find(c=>c.kind==='contact'&&c.id===from);
   if(!cable)return null;
   const [red,com]=insertion?[insertion.a,insertion.b].map(hole=>({hole,point:geometry.point(hole)})):
    [{label:'Capo del cavo dal + alimentatore',point:cable.a.point},{hole:cable.b.hole,point:cable.b.point}];
   const detail=insertion?'Rimuovi il ponticello fra '+red.hole+' e '+com.hole+'.':
    'Scollega il cavo dal foro '+com.hole+'. Collega il suo capo libero al rosso e il COM al foro indicato.';
   return {points:[{...step.points[0],...red},{...step.points[1],...com}],cable,detail};
  }
  return {points:step.points.map(p=>{
   const ref=resolve(p.ref),hole=model.pinHoles[ref];
   if(!hole)return p;
   const available=step.parameter?hole:probe(hole),target=available||hole;
   return {...p,hole:target,point:geometry.point(target),sameStrip:!available};
  })};
 }
 return {forCircuit,forCapture,captureLinks,captureTarget,captureContext,boardPoints};
});
