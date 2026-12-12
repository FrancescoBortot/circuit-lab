(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./breadboard-model.js'),require('./lab-model.js'),require('./free-model.js'),require('./latex-export.js'),require('./mos-pinout.js'));else root.BreadboardRender=factory(root.BreadboardModel,root.LabModel,root.FreeModel,root.LatexExport,root.MosPinout);})(typeof globalThis!=='undefined'?globalThis:this,function(B,L,M,X,MosPinout){
 'use strict';const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=L.format;
 const text=(x,y,s,size=12,color='#344b43',attrs='')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${attrs}>${esc(s)}</text>`;
 const instrumentPoint=(x,y)=>({x:x*.8,y:y*.8});
 const path=p=>p.map((v,i)=>(i?'L':'M')+v.x+' '+v.y).join(' '),p=(x,y)=>({x,y});
 function geometry(model){const rows=model.modules[0]?.rows||30,width=900,boardHeight=465+(rows-30)*14,height=726+(rows-30)*14,positions={M1:{x:265,y:190}};return{width,height,boardHeight,positions,point:hole=>{const at=positions[hole.split(':')[0]],q=B.localPoint(hole);return{x:at.x+q.x,y:at.y+q.y};}};}
 function frame(model,step=3,framing='bench'){const g=geometry(model);if(framing!=='board'||!model.modules.length)return{x:0,y:0,width:g.width,height:g.height};return{x:225,y:175,width:450,height:g.boardHeight+40};}
 const action=(kind,id,label,content,attrs='',classes='')=>`<g data-bb-${kind}="${esc(id)}" role="button" tabindex="0" aria-label="${esc(label)}" class="bb-hit${classes?' '+classes:''}" ${attrs}><title>${esc(label)}</title>${content}</g>`;

 function connections(model){
  if(model.empty)return[];const g=geometry(model),point=g.point,records=[],net=n=>model.nets.find(v=>v.index===n);
  const endpoint=(hole,label)=>({hole,point:point(hole),label:(label||netForHole(hole))+' · '+hole});
  function netForHole(hole){return model.nets.find(n=>n.groups.includes(B.group(hole)))?.name||hole;}
  function add(kind,id,node,a,b,route,stage,color=null,dash=null){records.push({kind,id,key:kind+':'+id,node,net:net(node)?.id,color:color||net(node)?.color||'#6b7a8c',a,b,route,stage,dash});}
  const lanes={left:[],right:[],cross:[]},overlaps=(a,b)=>a.lo<=b.hi+5&&b.lo<=a.hi+5;
  function laneIndex(side,span){let i=0;while(lanes[side][i]?.some(other=>overlaps(span,other)))i++;(lanes[side][i]||=[]).push(span);return i;}
  for(const[i,w]of model.wires.entries()){const a=endpoint(w.a),b=endpoint(w.b),ma=g.positions[w.a.split(':')[0]],mb=g.positions[w.b.split(':')[0]],sideA=B.localPoint(w.a).x<185,sideB=B.localPoint(w.b).x<185;let route;
   if(ma===mb&&sideA===sideB){const slot=laneIndex(sideA?'left':'right',{lo:Math.min(a.point.y,b.point.y),hi:Math.max(a.point.y,b.point.y)}),lane=ma.x+(sideA?(slot<4?49+slot*5:-12-(slot-4)*9):(slot<4?321-slot*5:382+(slot-4)*9));route=[a.point,p(lane,a.point.y),p(lane,b.point.y),b.point];}else{const base=ma===mb?Math.max(a.point.y,b.point.y,ma.y+260)+12:Math.max(ma.y,mb.y)+470,slot=laneIndex('cross',{lo:Math.min(a.point.x,b.point.x),hi:Math.max(a.point.x,b.point.x)}),y=Math.min(base+slot*8,ma.y+g.boardHeight-8);route=[a.point,p(a.point.x,y),p(b.point.x,y),b.point];}
   add('wire',w.id,w.node,a,b,route,typeof w.node==='string'||w.node===-1||model.dcSources?.some(c=>model.topology.nodes[c.id+':p']===w.node)?1:2);
  }
  for(const c of model.contacts.filter(c=>c.kind==='supply'||c.kind==='supply-ground')){const ground=c.kind==='supply-ground',positive=c.node.endsWith?.('+'),port=instrumentPoint(ground?155:positive?78:232,169),b=endpoint(c.hole),a={point:port,label:ground?'Alimentatore · GND':positive?'Alimentatore · V+':'Alimentatore · V−'},y=165+(ground?8:positive?0:4);add('contact',c.id,c.node,a,b,[port,p(port.x,y),p(b.point.x,y),b.point],1);}
  for(const [i,source] of (model.dcSources||[]).entries())for(const pin of ['p','n']){
   const c=model.contacts.find(c=>c.ref===source.id+':'+pin),hot=pin==='p',port=instrumentPoint(hot?(model.dcSources.length>2?[65,118,225][i]:i?232:78):155,169);
   const a={point:port,label:'Alimentatore · '+source.label+(hot?'':' · ritorno GND')},b=endpoint(c.hole),y=174+i*9+(hot?0:4);
   add('contact',c.id,c.node,a,b,[port,p(port.x,y),p(b.point.x,y),b.point],1,hot?([B.palette.positive,B.palette.input2,B.palette.positive][i]):B.palette.ground);
  }
  for(const[i,src]of model.sources.entries())for(const pin of ['p','n']){const c=model.contacts.find(c=>c.ref===src.id+':'+pin),a={point:instrumentPoint(415+i*214+(pin==='n'?10:0),169),label:'AFG CH'+(i+1)+' · '+(pin==='p'?'segnale':'ritorno')},b=endpoint(c.hole),y=181+i*6+(pin==='n'?3:0);add('contact',c.id,c.node,a,b,[a.point,p(a.point.x,y),p(b.point.x,y),b.point],2,null,pin==='n'?'4 3':null);}
  for(const[i,ch]of model.channels.entries()){const b=endpoint(ch.hole,ch.target),ma=g.positions[ch.hole.split(':')[0]],neck=p(ma.x-42-i*23,b.point.y-24),port=instrumentPoint(ch.id==='CH1'?862:994,169),a={point:port,label:'Oscilloscopio '+ch.id+' · puntale'};add('channel',ch.id+'tip',ch.node,a,b,[port,p(port.x,167+i*7),p(neck.x,167+i*7),neck,p(neck.x,b.point.y),b.point],3,ch.color);records.at(-1).probe={point:neck,label:ch.id};
   if(ch.ground){const a={point:p(neck.x+4,neck.y+6),label:'Sonda '+ch.id+' · clip di massa'},b=endpoint(ch.ground,'GND'),lane=ma.x+30+i*3;add('channel',ch.id+'ground',-1,a,b,[a.point,p(lane,a.point.y),p(lane,b.point.y),b.point],3,B.palette.ground,'4 3');}
  }return records;
 }
 function traceStage(model,trace){
  const cables=connections(model);let stage=0;
  for(const terminal of [trace.from,trace.to])if(terminal.instrument)stage=Math.max(stage,terminal.part==='PSU'?1:2);
  for(const segment of trace.segments)if(segment.kind==='wire')stage=Math.max(stage,cables.find(c=>c.key==='wire:'+segment.id)?.stage??0);
  return stage;
 }
 function board(model,state={}){
  if(model.empty)return'';const g=geometry(model),point=g.point,phase=state.step??3,view=frame(model,phase,state.framing),net=model.nets.find(n=>n.id===state.net),focused=net?.index,focus=phase!==0&&state.net!=null;
  const stageAttrs=stage=>`data-bb-stage="${stage}"${stage>phase?' style="display:none" aria-hidden="true"':''}`;
  const alpha=n=>focus&&n!==focused?'.13':'1',nFor=ref=>model.topology.nodes[ref],netFor=n=>model.nets.find(v=>v.index===n),color=n=>netFor(n)?.color||'#6d7a88';
  let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view.x} ${view.y} ${view.width} ${view.height}" font-family="Arial,sans-serif" class="bb-board" tabindex="0" role="group" aria-label="Breadboard del circuito corrente"><rect width="${g.width}" height="${g.height}" fill="#f3f5f0"/>`;
  const sourceInfo=i=>{const c=model.sources[i];if(!c)return['LIBERO',''];const w=c.wave,periodic=['sine','square','triangle'].includes(w.kind);return[c.id+' · '+({sine:'sin',square:'quadra',triangle:'triang',dc:'DC',step:'gradino',pulse:'impulso',pwl:'PWL'}[w.kind]||w.kind),periodic?fmt(w.vpp,'V')+'pp · '+fmt(w.frequency,'Hz'):w.kind==='pwl'?w.points.length+' punti':fmt((w.level??0)*(w.polarity??1),'V')];};
  s+='<g class="bb-instruments" transform="scale(.8)"><g data-bb-instrument="power" '+stageAttrs(1)+'><rect x="25" y="20" width="260" height="170" rx="10" fill="#e8e5d8" stroke="#b9c6b8"/>'+text(42,45,model.dcSources?.length>2?'Alimentazioni DC':'TTi EB2025T',14,'#344d41','font-weight="700"');
  const amp=model.parts.find(v=>v.type==='U'),q=amp&&M.physical(amp.component),dc=model.dcSources||[],supplyText=q?fmt(q.positive,'V')+' / '+fmt(q.negative,'V'):dc.length?dc.map(c=>c.label+' '+fmt(c.wave.level,'V')).join(' / '):'Non richiesto';
  s+=(q?action('source-field',amp.id+'|'+(amp.component.model==='physical'?'positive':'rail'),'Modifica tensione alimentatore',text(42,78,supplyText,18)):text(42,78,supplyText,dc.length>2?12:18))+text(42,101,q?'B / C · riferimento centrale GND':dc.length?'Uscite DC · ritorno comune GND':'Circuito passivo',10);
  const supplyLabels=dc.length>2?[dc[0].label,dc[1].label,'GND',dc[2].label]:dc.length?[dc[0].label,'GND',dc[1]?.label].filter(Boolean):[];
  s+=(q?content=>action('action','supply','Modifica alimentazioni',content):content=>content)(`<rect x="40" y="116" width="230" height="31" rx="5" fill="#f9f8ef"/>${text(53,137,q?'V+  /  GND  /  V−':supplyLabels.join('  /  ')||'Alimentatore non collegato',12)}`);
  const psuPorts=dc.length>2?[[65,'positive'],[118,'input2'],[155,'ground'],[225,'positive']]:[[78,'positive'],[155,'ground'],[232,dc.length===2?'input2':'negative']];
  for(const [x,color] of psuPorts)s+=`<circle cx="${x}" cy="169" r="7" fill="${B.palette[color]}" stroke="#fff" stroke-width="2"/>`;
  s+='</g><g data-bb-instrument="generator" '+stageAttrs(2)+'><rect x="310" y="20" width="450" height="170" rx="10" fill="#e8e5d8" stroke="#b9c6b8"/>'+text(328,45,'Tektronix AFG1022',14,'#344d41','font-weight="700"');
  const srcPorts=[];for(let i=0;i<2;i++){const x=328+i*214,c=model.sources[i],[a,b]=sourceInfo(i),col=i?B.palette.input2:B.palette.input;srcPorts.push(p(x+87,169));let content=`<rect x="${x}" y="57" width="197" height="94" rx="6" fill="${c?'#243c4c':'#d6dace'}"/>${text(x+12,78,'CH'+(i+1),12,c?'#ffffff':'#657665','font-weight="700"')}${text(x+12,104,a,13,c?'#ffffff':'#657665')}${c?(['sine','square','triangle'].includes(c.wave.kind)?action('source-field',c.id+'|vpp','Modifica ampiezza CH'+(i+1),`<rect x="${x+7}" y="${111}" width="85" height="24" fill="transparent"/>${text(x+12,127,fmt(c.wave.vpp,'V')+'pp',12,'#f2fbff')}`)+action('source-field',c.id+'|frequency','Modifica frequenza CH'+(i+1),`<rect x="${x+100}" y="111" width="91" height="24" fill="transparent"/>${text(x+105,127,fmt(c.wave.frequency,'Hz'),12,'#f2fbff')}`):action('source-field',c.id+'|level','Modifica livello CH'+(i+1),text(x+12,127,b,12,'#f2fbff'))):''}${c&&['sine','square','triangle'].includes(c.wave.kind)?text(x+12,143,'Offset '+fmt(c.wave.offset*(c.wave.polarity??1),'V')+' · φ '+fmt(((c.wave.phase+((c.wave.polarity??1)<0?180:0)+180)%360+360)%360-180,'°'),9,'#b6d0cb'):''}<circle cx="${x+87}" cy="169" r="8" fill="${c?col:'#a3aca0'}" stroke="#fff" stroke-width="2"/>`;
   s+=c?action('source',c.id,'Generatore CH'+(i+1)+' · '+c.id,content):`<g aria-label="Generatore CH2 libero">${content}</g>`;
  }
  s+='</g>';
  if(['diode-iv','mos-iv'].includes(model.experiment)){
   s+='<g '+stageAttrs(3)+'><rect x="785" y="20" width="290" height="170" rx="10" fill="#e8e5d8" stroke="#b9c6b8"/>'+
    text(800,45,'Misure in continua',14,'#344d41','font-weight="700"')+
    text(800,86,'Voltmetro ai capi del punto di misura',12)+
    text(800,111,'Amperometro in serie',12)+'</g>';
  }else{
  s+='<g data-bb-instrument="scope" '+stageAttrs(3)+'><rect x="785" y="20" width="290" height="170" rx="10" fill="#e8e5d8" stroke="#b9c6b8"/>'+text(800,45,'Tektronix TBS 1102B',14,'#344d41','font-weight="700"');
  let screen='<rect x="800" y="58" width="258" height="87" rx="5" fill="#1b303b"/>';
  for(let i=0;i<2;i++){const ch=model.channels.find(ch=>ch.id==='CH'+(i+1)),n=ch&&netFor(ch.node);screen+=text(812,86+i*25,'CH'+(i+1)+'  '+(ch?(n?.name||ch.target)+(ch.kind==='probe10'?' · ×10':'')+' · '+ch.coupling.toUpperCase():'non collegato'),12,i?B.palette.channel2:'#e6c339');}
  s+=action('action','scope','Collegamenti oscilloscopio',screen);
  for(let i=0;i<2;i++)s+=action('action','scope','Impostazioni oscilloscopio CH'+(i+1),`<circle cx="${862+i*132}" cy="169" r="8" fill="${i?B.palette.channel2:B.palette.channel1}" stroke="#fff" stroke-width="2"/>${text(833+i*132,158,'CH'+(i+1),10)}`);
  s+='</g>';
  }
  s+='</g>';
  for(const mod of model.modules){const a=g.positions[mod.id];s+=`<g data-bb-board="${mod.id}"><rect x="${a.x}" y="${a.y}" width="370" height="${g.boardHeight}" rx="10" fill="#eeeee2" stroke="#c8d0c0"/><rect x="${a.x+157}" y="${a.y+31}" width="56" height="${g.boardHeight-38}" rx="4" fill="#d7dbcc"/>${text(a.x+10,a.y+22,'Breadboard · '+mod.rows+' file',10)}`;
   for(const rail of ['L1','L2','R1','R2'])s+=text(point(mod.id+':'+rail+'.1').x,a.y+35,rail,7,'#7e897b','text-anchor="middle"');
   for(const[c,x]of [...'abcdefghij'].map(c=>[c,point(mod.id+':'+c+'1').x]))s+=text(x,a.y+35,c,9,'#7e897b','text-anchor="middle"');
   for(const gr of mod.groups){const n=model.nets.find(n=>n.groups.includes(B.group(gr[0]))),highlight=focus&&n?.index===focused;s+=`<g data-bb-strip="${esc(B.group(gr[0]))}" data-bb-node="${esc(n?.index??'')}" class="bb-strip"><path class="bb-track" d="${path([point(gr[0]),point(gr.at(-1))])}" stroke="${n?.color||'#97a68a'}" stroke-width="6" opacity="${(state.tracks||highlight) ? .35 : 0}" stroke-linecap="round"/>`;for(const h of gr){const a=point(h);s+=`<rect x="${a.x-2.5}" y="${a.y-2.5}" width="5" height="5" rx="1" fill="#85907c"/>`;}s+='</g>'; }
   for(let r=1;r<=mod.rows;r++)for(const x of [a.x+8,a.x+358])s+=text(x,a.y+49+(r-1)*14,r,r%5===0?10:8,'#84907d',`text-anchor="middle" data-bb-row="${mod.id}:${r}"${r!==1&&r%5!==0&&r!==mod.rows?' class="bb-row-detail"':''}`);s+='</g>';
  }
  for(const c of connections(model)){const label=c.a.label+' → '+c.b.label,ends=[c.route[0],c.route.at(-1)];s+=action(c.kind,c.id,label,`<path class="bb-cable-hit" d="${path(c.route)}" fill="none" stroke="transparent" stroke-width="16"/><path class="bb-cable-halo" d="${path(c.route)}" fill="none" stroke="#fffef6" stroke-width="8" stroke-linejoin="round"/><path class="bb-cable-ink" d="${path(c.route)}" fill="none" stroke="${c.color}" stroke-width="3.6" ${c.dash?'stroke-dasharray="'+c.dash+'"':''} stroke-linejoin="round" stroke-linecap="round"/>${c.kind==='wire'?`<g class="bb-wire-label" pointer-events="none"><rect x="${c.route[1].x-13}" y="${(c.route[1].y+c.route[2].y)/2-10}" width="30" height="18" rx="4" fill="#fffef6" stroke="${c.color}"/>${text(c.route[1].x+2,(c.route[1].y+c.route[2].y)/2+3,c.id,10,c.color,'text-anchor="middle"')}</g>`:''}${ends.map(p=>`<circle class="bb-cable-end" cx="${p.x}" cy="${p.y}" r="4" fill="${c.color}" stroke="#fffef6" stroke-width="1.5"/>`).join('')}${c.probe?`<rect x="${c.probe.point.x-13}" y="${c.probe.point.y-9}" width="28" height="17" rx="4" fill="#fffef6" stroke="${c.color}"/>${text(c.probe.point.x+1,c.probe.point.y+3,c.probe.label,9,c.color,'text-anchor="middle"')}`:''}`,`data-bb-cable="${esc(c.key)}" ${stageAttrs(c.stage)} data-bb-node="${esc(c.node)}" data-bb-from="${esc(c.a.label)}" data-bb-to="${esc(c.b.label)}"`);}
  for(const c of model.parts){const selected=state.part===c.id,partNodes=Object.keys(c.holes).map(pin=>c.physical?(model.devicePins.find(v=>v.component===c.id&&v.hole===c.holes[pin])?.node??nFor(c.id+':'+pin)):c.auxiliary?(model.nets.find(n=>n.groups.includes(B.group(c.holes[pin])))?.index):nFor(c.id+':'+pin)),dim=phase!==0&&focus&&!partNodes.includes(focused),opacity=dim ? .18 : 1;
   if(c.physical){const size=Object.keys(c.physical).length,half=size/2,device=B.partLabel(c)||'TL082C',a=point(c.physical[1]),b=point(c.physical[size]),x=a.x+12,y=a.y-11,w=b.x-a.x-24,h=(half-1)*14+23;s+=action('part',c.id,c.id+' · '+device,c.section==='B'?`<rect x="${x+w/2}" y="${y}" width="${w/2}" height="${h}" rx="3" fill="transparent" stroke="#94743a" stroke-dasharray="3 2"/><title>${esc(c.packageId+' · B · '+c.id)}</title>`:`<g opacity="${opacity}">${Object.entries(c.physical).map(([n,h])=>{const q=point(h);return `<path d="M${q.x} ${q.y}H${Number(n)<=half?x:x+w}" stroke="#9b9e8d" stroke-width="4"/>`;}).join('')}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#293a34" stroke="${selected?'#f3b34c':'#172e24'}" stroke-width="${selected?3:1}"/><path d="M${x+w/2-8} ${y} a8 7 0 0 0 16 0" fill="#d8dfcb"/><circle cx="${x+6}" cy="${y+10}" r="2.5" fill="#d2dec5"/>${text(x+w/2,y+h/2,device,10,'#f1f6eb','text-anchor="middle"')}${text(x+w/2,y+h/2+17,c.packageId||c.id,10,'#b4cbb7','text-anchor="middle"')}</g>`,stageAttrs(0));
    for(const pin of model.devicePins.filter(v=>v.component===c.id)){const at=point(pin.hole),left=pin.number<=half,ink=color(pin.node);s+=action('pin',c.id+':'+pin.number,c.id+' pin '+pin.number+' '+pin.name+' · '+pin.hole,`<rect x="${left?at.x-15:x+w-1}" y="${at.y-6.5}" width="${Math.abs(at.x-(left?x:x+w))+16}" height="13" fill="transparent"/><path d="M${at.x} ${at.y}H${left?x:x+w}" stroke="${ink}" stroke-width="4"/>${state.pins?text(at.x+(left?-8:8),at.y+3,pin.number,9,ink,`text-anchor="${left?'end':'start'}" class="bb-pin-number"`):''}`);}
   }else{const a=point(c.holes.a),b=point(c.holes.b),cx=(a.x+b.x)/2,cy=(a.y+b.y)/2,angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI,value=c.type==='D'?B.partLabel(c):fmt(c.component.value,c.type==='R'?'Ω':c.type==='L'?'H':'F');let body;
    if(c.type==='R')body=`<g transform="translate(${cx} ${cy}) rotate(${angle})"><rect x="-16" y="-6" width="32" height="12" rx="4" fill="#d8bb87" stroke="#987441"/><path d="M-9-6v12M-2-6v12M8-6v12" stroke="#85623b" stroke-width="3"/></g>`;
    else if(c.type==='D')body=value.startsWith('LED')
     ?`<g transform="translate(${cx} ${cy}) rotate(${angle})"><path d="M8-10H0A10 10 0 0 0 0 10H8Z" fill="#c94742" stroke="#8d302e"/><path d="M8-10V10" stroke="#4c2728" stroke-width="3"/></g>`
     :`<g transform="translate(${cx} ${cy}) rotate(${angle})"><rect x="-14" y="-6" width="28" height="12" rx="5" fill="#dd875b" stroke="#895638"/><path d="M8 -6v12" stroke="#252a29" stroke-width="4"/></g>`;
    else if(c.polarized)body=`<g transform="translate(${cx} ${cy}) rotate(${angle})"><rect x="-12" y="-9" width="24" height="18" rx="4" fill="#30443d"/><path d="M7 -9v18" stroke="#d9dacf" stroke-width="4"/></g>`;
    else if(c.type==='C')body=`<circle cx="${cx}" cy="${cy}" r="8" fill="#cc9554" stroke="#94713e"/>`;else body=`<ellipse cx="${cx}" cy="${cy}" rx="16" ry="9" fill="#ad8860" stroke="#6a553c"/>`;
    const id=c.auxiliary?(c.id.endsWith('+')?'C+':'C−'):c.id,label=state.compactLabels?id:id+' · '+value,labelWidth=label.length*7+14;
    s+=action('part',c.id,c.id+' · '+value,`<g opacity="${opacity}"><path d="${path([a,b])}" stroke="#7f8e7b" stroke-width="2"/>${body}<g class="bb-part-label"><rect x="${cx-labelWidth/2}" y="${cy-29}" width="${labelWidth}" height="20" rx="3" fill="#fffff7" opacity=".94"/>${text(cx-labelWidth/2+7,cy-15,label,12,'#293b32','font-weight="700"')}</g><circle cx="${a.x}" cy="${a.y}" r="3" fill="${color(partNodes[0])}"/><circle cx="${b.x}" cy="${b.y}" r="3" fill="${color(partNodes[1])}"/></g>`,stageAttrs(c.auxiliary?1:0));
   }
  }
  s+='<g class="bb-endpoint-layer">'+connections(model).flatMap(c=>[c.route[0],c.route.at(-1)].map(point=>`<circle class="bb-cable-terminal" ${stageAttrs(c.stage)} data-bb-endpoint="${esc(c.kind+'|'+c.id)}" data-bb-node="${esc(c.node)}" data-bb-cable-ref="${esc(c.key)}" cx="${point.x}" cy="${point.y}" r="4" fill="${c.color}" stroke="#fffef6" stroke-width="1.5"><title>${esc(c.a.label+' → '+c.b.label)}</title></circle>`)).join('')+'</g>';
  if(state.locate){
   const mappedHoles=new Set(Object.keys(model.topology.nodes).map(ref=>model.pinHoles[ref]).filter(Boolean));
   s+='<g class="bb-mapped-holes">'+[...mappedHoles].map(hole=>{
    const at=point(hole),label=hole.split(':')[1];
    return action('hole',hole,'Foro '+label+' · individua nello schema',`<circle fill="transparent" cx="${at.x}" cy="${at.y}" r="6"/><circle class="bb-location-ring" fill="none" cx="${at.x}" cy="${at.y}" r="8"/>`);
   }).join('')+'</g>';
  }
  s+='<g class="bb-inspection-layer"></g><g class="bb-build-markers" pointer-events="none"></g>';
  if(!state.compactLabels)s+=text(view.x+18,view.y+view.height-8,phase===3?'Clicca un componente per seguire i suoi collegamenti.':'Montaggio · '+['Solo componenti · senza cavi e strumenti','Alimentazioni e GND','Generatore','Sonde'][phase],11,'#65756b','data-bb-guide-caption=""');return s+'</svg>';
 }
 function assemblySteps(model){
  if(model.empty)return[];const point=geometry(model).point,short=h=>h.split(':')[1];
  const parts=model.parts.map(c=>({phase:c.auxiliary?1:0,kind:'part',id:c.id,
   purpose:c.type==='D'?(B.partLabel(c).startsWith('LED')?'Il lato piatto del LED identifica il catodo.':'La fascia sul corpo del 1N4148 identifica il catodo.'):c.polarized?'Il positivo di C1 va al nodo OUT e il negativo a GND.':c.type==='DIP14'?'Allinea la tacca e verifica i pin 7 (VSS) e 14 (VDD). I gate inutilizzati vanno a un riferimento definito.':c.type==='U'?({Upre:'L’operazionale con Cfpre converte la carica in tensione.',Ubuf:'Il buffer separa i due stadi: evita che il secondo carichi il primo.',Uout:'Il buffer di uscita pilota il carico senza modificare il guadagno ideale.',Ufinal:'Lo stadio finale amplifica il segnale tramite la retroazione con Rgain e Ri.'}[c.id]||'L’operazionale amplifica la differenza tra i due ingressi; la retroazione ne determina il comportamento.'):c.auxiliary?'Filtro i disturbi dell’alimentazione con questo condensatore.':c.type==='R'?({Rin:'Inserisco Rin: converte l’impulso di tensione in corrente verso il preamplificatore.',Rfpre:'Inserisco Rfpre: scarica Cfpre e riporta il preamplificatore alla baseline.',Rsh1:'Inserisco Rsh1: con Csh1 stabilisce il tempo del primo stadio CR.',Rsh2:'Inserisco Rsh2: con Csh2 stabilisce il tempo del filtro RC.',Rpz:'Inserisco Rpz: compensa la coda del preamplificatore.',Rgain:'Inserisco Rgain: determina il guadagno dello stadio finale insieme a Ri.',Ri:'Inserisco Ri: completa il partitore di retroazione dello stadio finale.'}[c.id]||`Inserisco ${c.id}: la resistenza stabilisce la corrente nel suo ramo.`):c.type==='C'?({Cfpre:'Inserisco Cfpre: accumula la carica e la converte in tensione di uscita.',Csh1:'Inserisco Csh1: blocca la componente continua e forma lo stadio CR con Rsh1.',Csh2:'Inserisco Csh2: con Rsh2 filtra le variazioni rapide del segnale.'}[c.id]||`Inserisco ${c.id}: il condensatore accumula carica.`):`Inserisco ${c.id}: l’induttore si oppone alle variazioni di corrente.`,
   text:c.type==='D'?'Inserisci '+B.partLabel(c)+' rispettando anodo e catodo.':c.type==='DIP14'?'Inserisci il CD4007UB a cavallo del canale centrale, con la tacca in alto.':c.type==='U'?(c.section==='B'?`Usa ${c.id}, sezione B di ${c.packageId}: già inserito sul canale centrale.`:`Inserisci ${c.id} sul canale centrale, tacca in alto.`):`Inserisci ${c.id} (${fmt(c.component.value,{R:'Ω',C:'F',L:'H'}[c.type])}) nei due punti evidenziati.`,
   endpoints:c.physical?(c.section==='B'?model.devicePins.filter(p=>p.component===c.id):Object.entries(c.physical).map(([n,hole])=>({number:Number(n),hole}))).map(p=>({hole:p.hole,point:point(p.hole),label:`pin ${p.number} · ${short(p.hole)}`})):Object.entries(c.holes).map(([pin,hole])=>({hole,point:point(hole),label:(c.type==='D'?(pin==='a'?'Anodo':'Catodo'):c.polarized?(pin==='a'?'+':'−'):pin.toUpperCase())+' · '+short(hole)}))}));
  const cables=connections(model).map(c=>{
   const near=model.parts.filter(p=>!p.auxiliary&&Object.values(p.holes).some(h=>[c.a.hole,c.b.hole].filter(Boolean).some(end=>B.group(end)===B.group(h))));
   const resistor=near.find(p=>p.type==='R'),capacitor=near.find(p=>p.type==='C'),net=model.nets.find(n=>n.index===c.node);
   let purpose;
   if(c.kind==='channel')purpose=c.id.endsWith('ground')?'Collego la massa della sonda al riferimento di 0 V.':`Misuro la tensione del nodo ${net.name} rispetto a massa.`;
   else if(c.kind==='contact'&&c.id.startsWith('PSU:'))purpose=c.node===-1?'Collego il riferimento dell’alimentatore a massa (0 V).':`Porto ${net.name.endsWith('+')?'V+':'V−'} all’operazionale per alimentarlo.`;
   else if(c.kind==='contact'&&model.contacts.some(t=>t.id===c.id&&t.kind==='dc-source'))purpose=c.node===-1?'Collego il ritorno al riferimento comune GND.':'Collego l’uscita continua prevista dalla prova.';
   else if(c.kind==='contact')purpose=c.node===-1?'Collego il ritorno del generatore a massa.':'Applico il segnale del generatore al circuito.';
   else if(c.node===-1)purpose=resistor?`Collego ${resistor.id} a massa: questo terminale va a 0 V.`:capacitor?`Collego ${capacitor.id} a massa: questo terminale va a 0 V.`:'Collego questo ramo al riferimento comune di massa (0 V).';
   else if(typeof c.node==='string')purpose=c.node.startsWith('spare:')?'Chiudo la retroazione della sezione B inutilizzata.':'Collego la linea di alimentazione all’operazionale.';
   else if(net.refs.some(r=>r.endsWith(':out'))&&net.refs.some(r=>r.endsWith(':minus')))purpose='Chiudo la retroazione: riporto l’uscita all’ingresso −.';
   else purpose=`Unisco due tratti del nodo ${net.name}: avranno la stessa tensione.`;
   return{phase:c.stage,kind:c.kind,id:c.id,purpose,text:'Collega i due punti evidenziati.',endpoints:[c.a,c.b].map(e=>({...e,label:e.hole?short(e.hole):e.label}))};
  });
  return [...parts,...cables].sort((a,b)=>a.phase-b.phase);
 }
 function assemblyMarkers(model,step,framing='bench'){
  if(!step)return'';const center=geometry(model).positions.M1.x+185,view=frame(model,3,framing);
  return step.endpoints.map((e,i)=>{const{x,y}=e.point,left=step.endpoints.length>2?x<center:i%2===0,dx=left?-19:19,dy=step.endpoints.length>2?0:-17,label=(i+1)+' · '+e.label,width=label.length*6.5+12,lx=Math.max(view.x+4,Math.min(view.x+view.width-width-4,left?x+dx-width:x+dx)),height=step.endpoints.length>2?13:18,fontSize=step.endpoints.length>2?9:11,ly=Math.max(view.y+4,y+dy-height/2);
   return `<g data-bb-build-point="${i+1}" data-bb-hole="${esc(e.hole||'')}" aria-label="${esc(label)}"><title>${esc(label)}</title><path d="M${x-10} ${y}H${x+10}M${x} ${y-10}V${y+10}" stroke="#a85d00" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="7" fill="#fff9dd" stroke="#a85d00" stroke-width="2.5"/><circle cx="${x}" cy="${y}" r="2" fill="#a85d00"/><path d="M${x} ${y}L${x+dx} ${y+dy}" stroke="#a85d00" stroke-width="1.5"/><rect x="${lx}" y="${ly}" width="${width}" height="${height}" rx="4" fill="#fff9dd" stroke="#a85d00"/>${text(lx+6,ly+height-4,label,fontSize,'#684000','font-weight="700"')}</g>`;
  }).join('');
 }
 function schematic(model,state={}){
  if(model.empty)return'';const d=model.doc,t=model.topology,port=ref=>X.port(d,ref),net=ref=>model.nets.find(n=>n.index===t.nodes[ref]);
  const physicalPins=new Map(model.devicePins.map(p=>[p.hole,p.number]));
  const routed=d.wires.flatMap(w=>X.route(d,w)),x=Math.min(...d.components.map(c=>c.x-100),...routed.map(p=>p.x-30)),y=Math.min(...d.components.map(c=>c.y-100),...routed.map(p=>p.y-30)),w=Math.max(...d.components.map(c=>c.x+240),...routed.map(p=>p.x+30))-x,h=Math.max(...d.components.map(c=>c.y+100),...routed.map(p=>p.y+30))-y;
  let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" role="group" aria-label="Schema con gli stessi nodi della breadboard" class="bb-schema"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fffef9"/>`;
  for(const wire of d.wires){const a=port(wire.a),b=port(wire.b),n=net(wire.a),dim=state.net&&state.net!==n.id,points=X.route(d,wire);s+=action('net',n.id,n.name+' · '+wire.a+' → '+wire.b,`<path d="${path(points)}" fill="none" stroke="#fffef9" stroke-width="7"/><path d="${path(points)}" fill="none" stroke="${n.color}" stroke-width="3" opacity="${dim ? .12 : 1}"/>`);}
  const shapes={D:'M-44 0H-14M-14-14V14L14 0ZM14-15V15M14 0H44',M:'M-46 0H-6M-6-22V22M3-23V-9M3-5V5M3 9V23M3-18H24V-42M3 18H24V42M3 0H24V18',R:'M-44 0H-25V-9H25V9H-25V0M25 0H44',C:'M-34 0H-6M-6-18V18M6-18V18M6 0H34',L:'M-44 0H-25C-25-20-12-20-12 0C-12-20 0-20 0 0C0-20 12-20 12 0C12-20 25-20 25 0H44',U:'M-44-42V42L50 0ZM-52-25H-44M-52 25H-44M50 0H60M-36-25H-27M-36 25H-27M-31 20V30',V:'M0-43V-22M0 22V43M-6-7H6M0-13V-1M-6 9H6',G:'M0-22V0M-18 0H18M-12 6H12M-6 12H6',J:''};
  const pinCaptions=[],namedNodes=new Set(),componentNames=new Set(d.components.map(c=>c.id));
  for(const c of d.components){const upright=['R','C','L'].includes(c.type)&&c.rotation%180!==0,source=c.type==='V',labelAnchor=source?' text-anchor="end"':'',labelX=c.x+(source?-32:upright?60:c.type==='U'?-30:14),labelY=c.y+(source?4:upright?-5:c.type==='U'?72:-66);const value=['R','C','L'].includes(c.type)?fmt(c.value,{R:'Ω',C:'F',L:'H'}[c.type]):c.type==='U'?'TL082C · '+(model.parts.find(p=>p.id===c.id)?.section||'A'):c.type==='D'?(c.deviceLabel||'1N4148'):c.type==='M'?(c.polarity==='p'?'pMOS':'nMOS')+' · CD4007UB':'';s+=action('part',c.id,c.id+' '+value,`<g transform="translate(${c.x} ${c.y}) rotate(${c.rotation})${c.schematicFlipX?' scale(-1 1)':c.schematicFlipY?' scale(1 -1)':''}"><path d="${shapes[c.type]}" fill="${c.type==='U'?'#fffef9':'none'}" stroke="${state.part===c.id?'#d28d14':'#34483d'}" stroke-width="${state.part===c.id?4:2}"/>${c.type==='V'?'<circle r="22" fill="none" stroke="#34483d" stroke-width="2"/>':''}</g>${!['G','J'].includes(c.type)?text(labelX,labelY,c.id,19,'#32473c','font-weight="700"'+labelAnchor):''}${value?text(labelX,labelY+23,value,16,'#344b43','class="bb-schematic-value"'+labelAnchor):''}`);
   for(const pin of M.PINS[c.type]){
    const ref=c.id+':'+pin,a=port(ref),n=net(ref),number=['M','U'].includes(c.type)?physicalPins.get(model.pinHoles[ref]):null;
    const name=c.type==='M'?MosPinout.terminalName(pin):M.pinLabel(c.type,pin);
    const label=number?name+' · pin '+number:name;
    const dot=`<circle cx="${a.x}" cy="${a.y}" r="11" fill="transparent"/><circle class="bb-schema-terminal" cx="${a.x}" cy="${a.y}" r="5" fill="${n.color}"/><circle class="bb-location-ring" fill="none" cx="${a.x}" cy="${a.y}" r="9"/>`;
    if(number){
     const caption=(c.type==='M'?pin.toUpperCase():name)+' · '+number;
     const opampOut=c.type==='U'&&pin==='out';
     pinCaptions.push(action('ref',ref,c.id+' '+label+' · '+n.name,
      dot+text(a.x+(opampOut?12:-12),a.y+(pin==='g'||c.type==='U'?-12:5),caption,13,'#233d64',
        'class="bb-pin-number" text-anchor="'+(opampOut?'start':'end')+'" font-weight="700" stroke="#fffef9" stroke-width="4" paint-order="stroke"')));
    }else{
     const major=!/^N\d+$/.test(n.name)&&!componentNames.has(n.name)&&!namedNodes.has(n.index);
     if(major)namedNodes.add(n.index);
     s+=action('ref',ref,c.id+' '+label+' · '+n.name,dot+text(a.x+9,a.y-12,n.name,13,n.color,major?'font-weight="650"':'class="bb-node-detail"'));
    }
   }
  }return s+pinCaptions.join('')+'<g class="bb-schema-markers" aria-hidden="true" pointer-events="none"/></svg>';
 }
 return{board,schematic,geometry,frame,traceStage,connections,assemblySteps,assemblyMarkers,esc,fmt};
});
