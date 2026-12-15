const {test}=require('node:test');
const assert=require('node:assert/strict');
const B=require('../breadboard-model');
const F=require('../free-model');
const L=require('../lab-model');
const Guide=require('../measurement-guide');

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
 assert.equal(Guide.forCapture('derivative','tempo',L.defaults('derivative')).length,0);
});

test('Shaper CR–RC provides matching help for each acquisition and each bank reading',()=>{
 const capture=require('../lab-capture-model');
 const params=L.defaults('shaper');
 const bank=Guide.forCapture('shaper','banco',params);
 assert.deepEqual(bank.map(step=>step.field).sort((a,b)=>a-b),capture.sections('shaper')[0].fields.map((_,i)=>i));
 const byField=field=>bank.find(step=>step.field===field);
 assert.equal(byField(0).points[0].part,'Ubuf');
 assert.match(byField(0).detail,/pin 8/);
 assert.match(byField(1).detail,/pin 4/);
 assert.deepEqual(byField(2).points.map(point=>point.ref),['Rsh1:a','Rsh1:b']);
 assert.deepEqual(byField(5).points.map(point=>point.ref),['Csh2:a','Csh2:b']);
 assert.deepEqual(byField(6).points,[]);
 assert.deepEqual(byField(8).points.map(point=>point.ref),['@out','V1:n']);
 for(const section of capture.sections('shaper'))assert.ok(Guide.forCapture('shaper',section.id,params).length,section.id);
 assert.match(Guide.forCapture('shaper','taglio',params)[0].detail,/massimo.*Vpp OUT \/ Vpp IN/);
});
