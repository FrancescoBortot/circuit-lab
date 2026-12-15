const {test}=require('node:test');
const assert=require('node:assert/strict');
const B=require('../breadboard-model');
const F=require('../free-model');
const L=require('../lab-model');
const Guide=require('../measurement-guide');
const Capture=require('../lab-capture-model');
const Schematic=require('../guided-schematic');

test('every guided step resolves to the correct electrical strip on the reference breadboard',()=>{
 for(const experiment of L.CATALOG){
  const p=L.defaults(experiment.type);
  if(L.radiation.hasFinal(p))p.biasEnabled=true;
  const d=L.circuit({experiment:experiment.id,circuits:{[p.type]:p},analysis:L.analyses(p)[0][0]});
  const model=B.create(d,{semiconductorType:L.semiconductor.is(p)?p.type:undefined});
  const steps=Guide.forCircuit(p);
  assert.ok(steps.length,experiment.id);
  assert.equal(new Set(steps.map(s=>s.id)).size,steps.length,experiment.id);
  for(const step of steps){
   const resolved=Guide.boardPoints(model,step);
   assert.ok(resolved,experiment.id+' '+step.id);
   assert.ok(resolved.points.every(p=>Number.isFinite(p.point?.x)&&Number.isFinite(p.point?.y)),experiment.id+' '+step.id);
   if(step.series){
    assert.equal(resolved.cable.kind,'wire');
    const [red,com]=resolved.points.map(p=>p.hole);
    const remaining=model.wires.filter(w=>w.id!==resolved.cable.id);
    const groupReachable=(from,to)=>{
     const seen=new Set([B.group(from)]),queue=[B.group(from)];
     for(let i=0;i<queue.length;i++)for(const wire of remaining){
      const a=B.group(wire.a),b=B.group(wire.b),next=a===queue[i]?b:b===queue[i]?a:null;
      if(next&&!seen.has(next)){seen.add(next);queue.push(next);}
     }
     return seen.has(B.group(to));
    };
    assert.ok(groupReachable(model.pinHoles[step.points[0].ref],red));
    assert.ok(groupReachable(model.pinHoles[step.points[1].ref],com));
    assert.ok(!groupReachable(red,com));
    continue;
   }
   for(const point of resolved.points){
    const ref=point.ref==='@out'?model.doc.probes.output:point.ref;
    const node=model.topology.nodes[ref];
    assert.ok(model.nets.find(n=>n.index===node)?.groups.includes(B.group(point.hole)),point.ref);
    if(!step.parameter&&!point.sameStrip)assert.ok(!model.occupied.includes(point.hole));
   }
  }
  assert.deepEqual(F.validate(model.doc),[]);
 }
});

test('acquisition help selects the intended terminal pair and measurement method',()=>{
 const rc=Guide.forCapture('rc','punti-bnc',L.defaults('rc'));
 assert.deepEqual(rc.map(step=>step.field),[0,1,2]);
 assert.deepEqual(rc.map(step=>step.points.map(point=>point.role)),
  [['CH1','Masse'],['CH2','Masse'],['CH2','Masse']]);
 assert.match(rc[2].detail,/1\/e/);
 const [bridge]=Guide.forCapture('bridge-rectifier','differenza',L.defaults('bridge-rectifier'));
 assert.deepEqual(bridge.points.map(point=>point.ref),['R1:a','R1:b','V1:n']);
 assert.match(bridge.detail,/CH2 − CH1/);
 const mos=Guide.forCapture('mos-iv','banco',L.defaults('mos-iv'));
 const vds=mos.find(step=>step.field===3),current=mos.find(step=>step.field===4);
 assert.deepEqual(vds.points.map(point=>point.ref),['M1:d','M1:s']);
 assert.equal(current.series,true);
 const idle=Guide.forCapture('mos-amplifier','banco',L.defaults('mos-amplifier')).find(step=>step.field===4);
 assert.deepEqual(idle.points.map(point=>point.ref),['RD:a','RD:b']);
 assert.match(idle.detail,/dividila per RD/);
 assert.equal(Guide.forCapture('derivative','tempo',L.defaults('derivative')).length,1);
});

test('Shaper CR–RC provides matching help for each acquisition and each bank reading',()=>{
 const params=L.defaults('shaper');
 const bank=Guide.forCapture('shaper','banco',params);
 assert.deepEqual(bank.map(step=>step.field).sort((a,b)=>a-b),Capture.sections('shaper')[0].fields.map((_,i)=>i));
 const byField=field=>bank.find(step=>step.field===field);
 assert.equal(byField(0).points[0].part,'Ubuf');
 assert.match(byField(0).detail,/pin 8/);
 assert.match(byField(1).detail,/pin 4/);
 assert.deepEqual(byField(2).points.map(point=>point.ref),['Rsh1:a','Rsh1:b']);
 assert.deepEqual(byField(5).points.map(point=>point.ref),['Csh2:a','Csh2:b']);
 assert.deepEqual(byField(6).points,[]);
 assert.deepEqual(byField(8).points.map(point=>point.ref),['@out','V1:n']);
 for(const section of Capture.sections('shaper'))assert.ok(Guide.forCapture('shaper',section.id,params).length,section.id);
 assert.match(Guide.forCapture('shaper','taglio',params)[0].detail,/massimo.*Vpp OUT \/ Vpp IN/);
});

test('every acquisition including legacy sections has a verified step for each reading',()=>{
 for(const experience of L.CATALOG){
  const p=L.defaults(experience.type);
  const doc={experiment:experience.id,analysis:L.analyses(p)[0][0],circuits:{[p.type]:p},layouts:{}};
  for(const section of Capture.sections(experience.id)){
   const key=experience.id+' · '+section.id,steps=Guide.forCapture(experience.id,section.id,p);
   assert.ok(steps.length,key);
   section.fields?.forEach((field,i)=>assert.ok(steps.some(step=>step.field===i),key+' · '+field.label));
   for(const step of steps){
    const context=Guide.captureContext(doc,p.type,step);
    const params=context.circuits[p.type];
    const full=L.usesNetwork(params)?L.network(params,L.semiconductor.is(params)?context.analysis:params.bodeInput):L.circuit(context);
    const drawing=L.usesNetwork(params)?Schematic.layout(full,params.type,params):full;
    const parts=new Map(drawing.components.map(component=>[component.id,component]));
    const identify=point=>point.ref==='@in'?drawing.probes.input:point.ref==='@out'?drawing.probes.output:point.ref;
    assert.ok(step.title&&step.mode,key);
    for(const point of step.points){
     const ref=identify(point),label=key+' · '+step.title+' · '+(point.part||ref);
     if(point.part)assert.ok(parts.has(point.part),label);
     else{
      assert.ok(ref,label);
      const [part,pin]=ref.split(':');
      assert.ok(F.PINS[parts.get(part)?.type]?.includes(pin),label);
     }
    }
    if(step.series){
     const [first,second]=step.points.map(identify),nodes=F.topology(drawing).nodes;
     assert.equal(nodes[first],nodes[second],key+' · '+step.title+' · ramo in serie');
    }
   }
  }
 }
});

test('probe previews use the selected circuit variant without changing saved settings',()=>{
 const p=L.defaults('shaper-buffer');
 const doc={experiment:'shaper-buffer',analysis:'time',circuits:{[p.type]:p},layouts:{}};
 const [buffered]=Guide.forCapture(p.type,'buffer',p);
 const [unbuffered]=Guide.forCapture(p.type,'senza',p);
 const bufferedContext=Guide.captureContext(doc,p.type,buffered);
 const unbufferedContext=Guide.captureContext(doc,p.type,unbuffered);
 assert.equal(L.circuit(bufferedContext).probes.output,'Uout:out');
 assert.equal(L.circuit(unbufferedContext).probes.output,'Csh2:a');
 assert.equal(doc.circuits[p.type],p);
 assert.equal(p.outputBuffer,true);
});

test('shared readings bind only the physical component used in the active montage',()=>{
 const links=(id,params,preset)=>Guide.captureLinks(id,params,preset,L.semiconductor.DIODE_RANGES);
 const component=(items,parameter)=>items.find(link=>link.parameter===parameter);
 const rc=L.defaults('rc'),r=component(links('rc',rc),'R');
 assert.equal(r.section.id,'banco');
 assert.equal(r.row,0);
 const mos=L.defaults('mos-iv');
 assert.equal(component(links('mos-iv',mos),'gateR').row,0);
 const pz=L.defaults('pz-shaper');
 assert.equal(component(links('pz-shaper',pz,'fast'),'Rsh1').section.id,'rapido');
 assert.equal(component(links('pz-shaper',pz,'compensated'),'Rsh1').section.id,'banco');
 const final=L.defaults('noninverting');
 assert.equal(component(links('noninverting',{...final,biasEnabled:true}),'Rgain').section.id,'banco');
 assert.equal(component(links('noninverting',{...final,biasEnabled:false}),'Rgain').section.id,'senza-bias');
 const diode=L.defaults('diode-iv');
 assert.equal(component(links('diode-iv',diode,'forward-1u'),'R1').row,3);
 assert.equal(component(links('diode-iv',diode,'forward-1m'),'R1').row,0);
 assert.equal(component(links('diode-iv',diode,'forward'),'R1'),undefined);
 const sweep=Guide.forCircuit(diode).find(step=>step.id==='diode-v');
 assert.equal(Guide.captureTarget(links('diode-iv',diode,'forward'),sweep).section.id,'iv');
 assert.equal(Guide.captureTarget(links('diode-iv',diode,'forward'),sweep).row,undefined);
});
