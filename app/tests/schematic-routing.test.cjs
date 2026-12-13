const {test}=require('node:test'),assert=require('node:assert/strict'),L=require('../lab-model'),M=require('../free-model'),X=require('../latex-export'),BR=require('../breadboard-render'),B=require('../breadboard-model');
function overlaps(a,b){const eps=1e-6;return Math.abs(a[0].x-a[1].x)<eps&&Math.abs(b[0].x-b[1].x)<eps&&Math.abs(a[0].x-b[0].x)<eps&&Math.min(...[a,b].map(s=>Math.max(...s.map(p=>p.y))))-Math.max(...[a,b].map(s=>Math.min(...s.map(p=>p.y))))>eps||Math.abs(a[0].y-a[1].y)<eps&&Math.abs(b[0].y-b[1].y)<eps&&Math.abs(a[0].y-b[0].y)<eps&&Math.min(...[a,b].map(s=>Math.max(...s.map(p=>p.x))))-Math.max(...[a,b].map(s=>Math.min(...s.map(p=>p.x))))>eps;}
test('guided circuit drawings never merge different nets onto the same segment',()=>{for(const c of L.CATALOG){const project={experiment:c.id,circuits:{[c.type]:L.defaults(c.type)},layouts:{},analysis:'time'},variants=[project];if(L.radiation.hasFinal({type:c.type})){const bias=M.clone(project);bias.circuits[c.type].biasEnabled=true;variants.push(bias);}for(const project of variants){const d=L.circuit(project),topology=M.topology(d),paths=d.wires.map(w=>({w,p:X.route(d,w)}));for(let i=0;i<paths.length;i++)for(let j=0;j<i;j++){const a=paths[i],b=paths[j];if(topology.nodes[a.w.a]===topology.nodes[b.w.a])continue;for(let k=1;k<a.p.length;k++)for(let q=1;q<b.p.length;q++)assert.ok(!overlaps([a.p[k-1],a.p[k]],[b.p[q-1],b.p[q]]),c.id+' '+a.w.a+' → '+a.w.b+' / '+b.w.a+' → '+b.w.b);}}}});
test('routing is presentation only and the breadboard schematic uses the same paths',()=>{for(const type of ['noninverting','detector-chain']){const p=L.defaults(type),project={experiment:type,circuits:{[type]:p},layouts:{},analysis:'time'},d=L.circuit(project),plain=M.clone(d);for(const w of plain.wires){delete w.route;delete w.offset;}assert.deepEqual(M.topology(d),M.topology(plain));assert.deepEqual(M.simulate(d).data.map(r=>r.out),M.simulate(plain).data.map(r=>r.out));const svg=BR.schematic(B.create(d));for(const w of d.wires){const path=X.route(d,w).map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' ');assert.ok(svg.includes('d="'+path+'"'));}}});

test('guided sheet diagrams preserve the connections between visible components',()=>{
 const G=require('../guided-schematic'),Bench=require('../bench-model'),Free=require('../free-model');
 for(const entry of L.CATALOG.filter(c=>c.day>=5)){
  const base=L.defaults(entry.type);
  for(const changes of [{},{externalLoad:true,gateMeter:true,RL:4700},{bench:{...Bench.defaults(),mode:'real'}}]){
   const p={...base,...changes},full=L.network(p);
   const original=JSON.stringify(full),nominal=Bench.remove(full),sheet=G.layout(full,entry.type,p);
   assert.equal(JSON.stringify(full),original);
   assert.deepEqual(Free.validate(sheet),[],entry.type);
   const before=Free.topology(nominal).nodes,after=Free.topology(sheet).nodes;
   const pins=sheet.components.filter(c=>!c.schematicDecoration).flatMap(c=>Free.PINS[c.type].map(pin=>c.id+':'+pin));
   for(const a of pins){
    assert.equal(after[a]<0,before[a]<0,entry.type+' ground '+a);
    for(const b of pins)assert.equal(after[a]===after[b],before[a]===before[b],entry.type+' '+a+' '+b);
   }
   for(const role of ['input','output']){
    assert.ok(pins.some(pin=>after[pin]===after[sheet.probes[role]]&&before[pin]===before[nominal.probes[role]]),entry.type+' '+role);
   }
  }
 }
});

test('the guided final stage preserves all terminal connections with and without bias',()=>{
 const {layout}=require('../guided-schematic'),Bench=require('../bench-model');
 for(const type of ['detector-chain','noninverting'])for(const biasEnabled of [false,true])for(const mode of ['ideal','real']){
  const p={...L.defaults(type),biasEnabled,bench:{...Bench.defaults(),mode}};
  const full=L.network(p),before=JSON.stringify(full),nominal=Bench.remove(full),sheet=layout(full,type,p);
  assert.equal(JSON.stringify(full),before);
  assert.deepEqual(M.validate(sheet),[]);
  const original=M.topology(nominal).nodes,drawn=M.topology(sheet).nodes;
  const pins=sheet.components.filter(c=>!c.schematicDecoration).flatMap(c=>M.PINS[c.type].map(pin=>c.id+':'+pin));
  for(const a of pins){
   assert.equal(drawn[a]<0,original[a]<0,a);
   for(const b of pins)assert.equal(drawn[a]===drawn[b],original[a]===original[b],a+' '+b);
  }
  assert.equal(drawn[sheet.probes.output],drawn['Ufinal:out']);
  assert.ok(sheet.components.some(c=>c.schematicJunction&&drawn[c.id+':j']===drawn['Ufinal:minus']));
 }
});

test('the compact CR–RC drawings preserve all electrical nodes and mark the buffer junctions',()=>{
 const {layout}=require('../guided-schematic'),Bench=require('../bench-model');
 const fixtures=[
  ['shaper'],['shaper-buffer'],['shaper-buffer',{outputBuffer:false}],
  ['preamp-shaper'],['pz-shaper'],['pz-shaper',{pzEnabled:false}],
  ['detector-chain'],['detector-chain',{biasEnabled:true}],['detector-chain',{biasEnabled:true,outputBuffer:true}]
 ];
 for(const [type,variant] of fixtures)for(const mode of ['ideal','real']){
  const p={...L.defaults(type),...variant,bench:{...Bench.defaults(),mode}};
  const full=L.network(p),original=JSON.stringify(full),nominal=Bench.remove(full);
  const sheet=layout(full,type,p),before=M.topology(nominal).nodes,after=M.topology(sheet).nodes;
  assert.equal(JSON.stringify(full),original);
  assert.deepEqual(M.validate(sheet),[],type+' '+mode);
  const pins=nominal.components.filter(c=>c.type!=='G').flatMap(c=>M.PINS[c.type].map(pin=>c.id+':'+pin));
  for(const a of pins){
   assert.equal(after[a]<0,before[a]<0,type+' ground '+a);
   for(const b of pins)assert.equal(after[a]===after[b],before[a]===before[b],type+' '+a+' '+b);
  }
  for(const role of ['input','output'])assert.ok(pins.some(pin=>
   after[pin]===after[sheet.probes[role]]&&before[pin]===before[nominal.probes[role]]),type+' '+role);
  for(const terminal of ['Rsh1:a','Ubuf:out']){
   const junction=sheet.components.find(c=>c.schematicJunction&&after[c.id+':j']===after[terminal]);
   assert.ok(junction,type+' '+terminal);
   const pin=junction.id+':j';
   assert.equal(sheet.wires.filter(w=>w.a===pin||w.b===pin).length,3);
  }
  assert.equal(sheet.components.find(c=>c.id==='Csh1').rotation,0);
  assert.equal(sheet.components.find(c=>c.id==='Rsh2').y,sheet.components.find(c=>c.id==='Ubuf').y);
 }
});

test('reworked laboratory drawings preserve every visible node in the corresponding circuit',()=>{
 const {layout}=require('../guided-schematic'),Bench=require('../bench-model');
 const cases=[
  ['preamp',{}],['cmos-nor',{}],['cmos-nand',{}],['precision-rectifier',{}],['bridge-rectifier',{}],
  ['bridge-rectifier',{bridgeLED:true}],['half-adder',{}],['half-adder',{adderLEDs:false}],
  ['nmos-nand',{}],['half-wave-rc',{externalLoad:true}],['mos-amplifier',{RL:4700}]
 ];
 for(const [type,variant] of cases){
  const p={...L.defaults(type),...variant},network=L.network(p),before=JSON.stringify(network);
  const nominal=Bench.remove(network),original=M.topology(nominal).nodes;
  const sheet=layout(network,type,p),drawn=M.topology(sheet).nodes;
  assert.equal(JSON.stringify(network),before,type);
  assert.deepEqual(M.validate(sheet),[],type);
  const pins=sheet.components.filter(c=>!c.schematicDecoration).flatMap(c=>M.PINS[c.type].map(pin=>c.id+':'+pin));
  for(const a of pins){
   assert.equal(drawn[a]<0,original[a]<0,type+' ground '+a);
   for(const b of pins)assert.equal(drawn[a]===drawn[b],original[a]===original[b],type+' '+a+' '+b);
  }
  for(const role of ['input','output'])assert.ok(pins.some(pin=>
   drawn[pin]===drawn[sheet.probes[role]]&&original[pin]===original[nominal.probes[role]]),type+' '+role);
 }
});

test('the bridge return, rectifier feedback and logic paths stay clear of unrelated symbols',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
 const {layout}=require('../guided-schematic'),{pathSegments,segmentHits}=require('../schematic-labels');
 const window={FreeModel:M,LabModel:L};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../free-canvas.js'),'utf8'),{window});
 const fixtures=[
  ['bridge-rectifier','V1','D1'],['precision-rectifier','D1','U2'],
  ['nmos-nand','V2'],['half-adder','VDD']
 ];
 for(const [type,...parts] of fixtures){
  const params=L.defaults(type),canvas=new window.FreeCanvas({},null);
  const sheet=canvas.doc=layout(L.network(params),type,params);
  for(const id of parts){
   const {x,y}=sheet.components.find(c=>c.id===id);
   const body={x:x-15,y:y-14,width:30,height:28};
   for(const w of sheet.wires.filter(w=>![w.a,w.b].some(pin=>pin.startsWith(id+':')))){
    const segments=pathSegments(canvas.route(w));
    assert.ok(segments.every(s=>!segmentHits(body,s,0)),type+' '+id+' '+w.a+' '+w.b);
   }
  }
  for(const w of sheet.wires){
   const [first,...rest]=pathSegments(canvas.route(w)),last=rest.at(-1)||first;
   const a=canvas.port(w.a),b=canvas.port(w.b);
   assert.ok(Math.hypot(first.x1-a.x,first.y1-a.y)<1e-6);
   assert.ok(Math.hypot(last.x2-b.x,last.y2-b.y)<1e-6);
  }
 }
});
