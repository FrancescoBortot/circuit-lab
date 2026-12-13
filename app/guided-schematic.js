/* Presentation-only layouts. The solver and circuit export keep the complete network. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./free-model.js'),require('./bench-model.js'));
  else root.GuidedSchematic=factory(root.FreeModel,root.BenchModel);
})(globalThis,function(Free,Bench){
  'use strict';

  function drawing(doc,prefix){
    const parts=new Map(doc.components.map(part=>[part.id,part]));
    doc.sheetSchematic=true;
    const place=(id,x,y,options)=>Object.assign(parts.get(id),{x,y},options);
    let wireId=0;
    const link=(a,b,route)=>doc.wires.push({id:prefix+'W'+(++wireId),a,b,...route});
    const path=(...pins)=>{
      for(let i=1;i<pins.length;i++)link(pins[i-1],pins[i]);
    };
    const point=(x,y,junction=false,type='J')=>{
      const id=prefix+type+doc.components.length;
      doc.components.push({...Free.component(type,id,x,y),schematicDecoration:true,schematicJunction:junction});
      return id+(type==='J'?':j':':g');
    };
    const tee=(x,y)=>point(x,y,true);
    const ground=(pin,x,y)=>path(pin,point(x,y,false,'G'));
    const clear=keep=>{
      doc.components=doc.components.filter(part=>keep(part));
      doc.wires=[];
    };
    return {parts,place,link,path,point,tee,ground,clear};
  }

  function preampStage(doc){
    const {parts,place,link,path,point,tee}=drawing(doc,'PA');
    const stage=new Set(['V1','Rin','Upre','Rfpre','Cfpre']);
    doc.wires=doc.wires.filter(w=>[w.a,w.b].some(pin=>!stage.has(pin.split(':')[0])));
    const groundOf=pin=>doc.wires.find(w=>w.a===pin).b.split(':')[0];
    place('V1',110,360);place('Rin',245,275);
    place('Upre',490,300);place('Rfpre',490,145);place('Cfpre',490,40);
    place(groundOf('V1:n'),110,456);
    place(groundOf('Upre:plus'),438,420);
    const sum=tee(365,275),feedbackIn=tee(365,145),feedbackOut=tee(595,145);
    const output=point(595,300,parts.has('Csh1'));
    link('V1:p','Rin:a',{route:'vertical',offset:-11});path('Rin:b',sum,'Upre:minus');
    path(sum,feedbackIn,'Rfpre:a');path('Rfpre:b',feedbackOut,output,'Upre:out');
    link(feedbackIn,'Cfpre:a',{route:'vertical',offset:-52.5});
    link(feedbackOut,'Cfpre:b',{route:'vertical',offset:-52.5});
    return output;
  }

  function cmosLogic(doc,type){
    const {place,path,point,tee,ground,clear}=drawing(doc,'CL');
    clear(part=>!['G','J'].includes(part.type)&&!['Rref','Rleak'].includes(part.id));
    const nor=type==='cmos-nor',left=470,right=675;
    const device=(id,rail,y,flipX,flipY)=>place(id,rail+(flipX?24:-24),y,
      {rotation:0,schematicFlipX:flipX,schematicFlipY:flipY});
    device('M2',left,145,false,true);
    device('M4',nor?left:right,nor?265:145,true,true);
    device('M1',left,nor?430:515,false,false);
    device('M3',nor?right:left,nor?430:375,true,false);
    place('VDD',855,111);place('V1',125,300);place('V2',960,374);
    const inputs=(source,x,bus,y,first,y1,second,y2)=>{
      const branch=tee(bus,y);
      path(source+':p',point(x,y),branch);
      path(branch,point(bus,y1),first+':g');path(branch,point(bus,y2),second+':g');
    };
    inputs('V1',125,245,225,'M2',145,'M1',nor?430:515);
    inputs('V2',960,795,300,'M4',nor?265:145,'M3',nor?430:375);
    ground('V1:n',125,400);ground('V2:n',960,475);ground('VDD:n',855,210);
    const rail=point(left,45),supply=point(855,45);
    path('VDD:p',supply);
    const output=tee(left,nor?347:253);
    if(nor){
      path(supply,rail,'M2:s');
      path('M2:d','M4:s');path('M4:d',output,'M1:d');
      path(output,point(right,347),'M3:d');ground('M3:s',right,535);
    }else{
      const tap=tee(right,45);
      path(supply,tap,rail,'M2:s');path(tap,'M4:s');
      path('M2:d',output,'M3:d');path('M4:d',point(right,253),output);
      path('M3:s','M1:d');
    }
    ground('M1:s',left,nor?535:622);
    return doc;
  }

  function precisionRectifier(doc){
    const {place,path,point,tee,ground,clear}=drawing(doc,'PR');
    clear(part=>!['G','J'].includes(part.type));
    const y=170;
    place('V1',90,285);
    for(const [id,x] of [['R1a',205],['R1b',423],['R2',660],['R1d',866]])place(id,x,y);
    place('R1c',435,56);
    place('U2',410,427);place('U1',834,326);
    place('D1',542,247);place('D2',432,327);
    const input=tee(90,y),n2=tee(317,y),v2=tee(542,y),n1=tee(765,y);
    const n2Lower=tee(317,327),aux=tee(542,327);
    path('V1:p',input,'R1a:a');path(input,point(90,56),'R1c:a');
    path('R1c:b',point(765,56),n1);
    path('R1a:b',n2,'R1b:a');path('R1b:b',v2,'R2:a');path('R2:b',n1,'R1d:a');
    path('R1d:b',point(967,y),point(967,326),'U1:out');
    path(n1,point(765,301),'U1:minus');ground('U1:plus',782,452);
    path(n2,n2Lower,point(317,402),'U2:minus');path(n2Lower,'D2:b');
    path(v2,'D1:a');path('D1:b',aux,'D2:a');path(aux,point(542,427),'U2:out');
    ground('U2:plus',358,550);ground('V1:n',90,388);
    return doc;
  }

  function diodeBridge(doc){
    const {place,path,point,tee,ground,clear}=drawing(doc,'DB');
    clear(part=>!['G','J'].includes(part.type));
    const x0=125,x1=305,x2=545,topY=100,midY=269,bottomY=438;
    place('V1',x0,midY);place('R1',(x1+x2)/2,midY);
    place('D1',x1,183);place('D4',x2,183);place('D3',x1,355);place('D2',x2,355);
    const top=tee(x1,topY),bottom=tee(x1,bottomY),a=tee(x1,midY),b=tee(x2,midY);
    const returnTap=tee(x0,bottomY);
    path('V1:p',point(x0,topY),top,point(x2,topY),'D4:b');path(top,'D1:a');
    path('V1:n',returnTap,bottom,point(x2,bottomY),'D2:b');path(bottom,'D3:a');
    path('D1:b',a,'D3:b');path(a,'R1:a');path('D4:a',b,'D2:a');path(b,'R1:b');
    ground(returnTap,x0,bottomY+56);
    return doc;
  }

  function shaperStage(doc,preampOut){
    const parts=new Map(doc.components.map(part=>[part.id,part]));
    const pre=parts.get('Upre'),source=pre||parts.get('V1');
    const x=source.x,y=pre?source.y:235;
    const place=(id,dx,dy,rotation=0)=>Object.assign(parts.get(id),{x:x+dx,y:y+dy,rotation});
    const ground=(pin,dx,dy)=>{
      const wire=doc.wires.find(wire=>wire.a===pin&&wire.b.endsWith(':g'));
      place(wire.b.split(':')[0],dx,dy);
    };
    if(!pre){
      place('V1',0,90);
      ground('V1:n',0,179);
    }
    place('Csh1',pre?202:135,0);
    place('Rsh1',pre?350:265,106,90);
    const amp=place('Ubuf',pre?492:412,-25);
    place('Rsh2',amp.x-x+190,-25);
    const cap=place('Csh2',amp.x-x+306,82,90);
    ground('Rsh1:b',parts.get('Rsh1').x-x,197);
    ground('Csh2:b',cap.x-x,163);
    const output=parts.get('Uout'),final=parts.get('Ufinal'),compensation=parts.get('Rpz');
    if(output)place('Uout',cap.x-x+162,-50);
    if(final)final.x=(output?.x??cap.x)+(parts.has('Vbias')?475:300);

    const rerouted=new Set(['Csh1','Ubuf','Rsh2','Rpz','Uout']);
    doc.wires=doc.wires.filter(wire=>![wire.a,wire.b].some(pin=>rerouted.has(pin.split(':')[0])));
    doc.sheetSchematic=true;
    const point=(x,y,junction=false)=>{
      const id='JSH'+doc.components.length;
      doc.components.push({...Free.component('J',id,x,y),schematicDecoration:true,schematicJunction:junction});
      return id+':j';
    };
    const connect=(a,b,route)=>doc.wires.push({id:'WSH'+doc.wires.length,a,b,...route});
    const path=(...pins)=>{
      for(let i=1;i<pins.length;i++)connect(pins[i-1],pins[i]);
    };
    function follower(part,junction){
      const tap=point(part.x+88,part.y,junction);
      connect(part.id+':minus',tap,{route:'vertical',offset:-70});
      connect(part.id+':out',tap);
      return tap;
    }
    const input=preampOut||point(x,y);
    if(!pre)path('V1:p',input);
    const toBuffer=point(parts.get('Rsh1').x,y,true);
    if(compensation){
      const capX=parts.get('Csh1').x,rx=capX-72,tx=capX+70;
      place('Rpz',capX-x,-122);
      const left=point(rx,y,true),right=point(tx,y,true);
      path(input,left,'Csh1:a');path('Csh1:b',right,toBuffer);
      connect(left,'Rpz:a',{route:'vertical',offset:-61});
      connect(right,'Rpz:b',{route:'vertical',offset:-61});
    }else{
      path(input,'Csh1:a');path('Csh1:b',toBuffer);
    }
    path(toBuffer,'Rsh1:a');path(toBuffer,'Ubuf:plus');
    path(follower(amp,true),'Rsh2:a');
    const filtered=point(cap.x,amp.y,Boolean(output||final));
    path('Rsh2:b',filtered,'Csh2:a');
    let tap=filtered;
    if(output){
      path(filtered,'Uout:plus');
      tap=follower(output,Boolean(final));
    }
    if(final){
      doc.wires=doc.wires.filter(wire=>wire.b!=='Ufinal:plus');
      path(tap,'Ufinal:plus');
    }else doc.probes.output=tap;
    return doc;
  }

  function finalStage(doc){
    const byId=new Map(doc.components.map(part=>[part.id,part]));
    const amp=byId.get('Ufinal');
    const input=doc.wires.find(wire=>wire.b==='Ufinal:plus').a;
    const source=byId.get(input.split(':')[0]);
    if(source.id==='V1'){
      source.x=amp.x-(byId.has('Vbias')?422:270);
      const ground=doc.wires.find(w=>w.a==='V1:n');
      Object.assign(byId.get(ground.b.split(':')[0]),{x:source.x,y:source.y+96});
    }
    const inputY=source.y+({V1:-43,Csh2:-34}[source.id]??0);
    const x=amp.x,y=inputY+50;
    Object.assign(amp,{y:inputY+25,schematicFlipY:true});
    Object.assign(byId.get('Ri'),{x:x-135,y:y+75});
    Object.assign(byId.get('Rgain'),{x:x-15,y:y+185});

    const stage=new Set(['Ufinal','Ri','Rgain','Rbias','Vbias']);
    const returns=new Set(doc.wires.filter(wire=>['Ri:b','Vbias:n'].includes(wire.a))
      .map(wire=>wire.b.split(':')[0]));
    doc.components=doc.components.filter(part=>!returns.has(part.id));
    doc.wires=doc.wires.filter(wire=>![wire.a,wire.b].some(pin=>stage.has(pin.split(':')[0])));
    doc.sheetSchematic=true;
    const point=(x,y,type='J',junction=false)=>{
      const id=(type==='J'?'JF':'GF')+doc.components.length;
      doc.components.push({...Free.component(type,id,x,y),schematicDecoration:true,schematicJunction:junction});
      return id+(type==='J'?':j':':g');
    };
    const path=(...pins)=>{
      for(let i=1;i<pins.length;i++)doc.wires.push({id:'WF'+doc.wires.length,a:pins[i-1],b:pins[i]});
    };

    const summing=point(x-135,y,'J',true);
    const feedback=point(x-215,y,'J',byId.has('Rbias'));
    const output=point(x+125,amp.y);
    path(input,'Ufinal:plus');
    path('Ufinal:minus',summing,feedback,point(x-215,y+185),'Rgain:a');
    path(summing,'Ri:a');
    path('Ri:b',point(x-135,y+157,'G'));
    path('Ufinal:out',output,point(x+125,y+185),'Rgain:b');
    if(byId.has('Rbias')){
      const fromShaper=source.schematicDecoration;
      const biasX=x-(fromShaper?389:355),biasY=y+(fromShaper?114:74);
      Object.assign(byId.get('Rbias'),{x:x-(fromShaper?285:270),y,schematicLabelBelow:true});
      Object.assign(byId.get('Vbias'),{x:biasX,y:biasY,schematicLabelRight:true});
      path(feedback,'Rbias:b');
      path('Rbias:a',point(biasX,y),'Vbias:p');
      path('Vbias:n',point(biasX,biasY+95,'G'));
    }
    doc.probes.output=output;
    return doc;
  }

  function layout(network,type,params){
    const doc=Bench.remove(network);
    const labels={
      'cmos-nor':{A:'M1:g',B:'M3:g',Y:'M1:d'},'cmos-nand':{A:'M1:g',B:'M3:g',Y:'M3:d'},
      'precision-rectifier':{'V₁':'R1a:a','V₂':'R2:a','Vₒ′':'U2:out',OUT:'U1:out'},
      'bridge-rectifier':{Vg:'V1:p',A:'R1:a',B:'R1:b'},
      'common-source':{IN:doc.probes.input,OUT:'C2:b'}
    };
    if(labels[type])doc.sheetProbes=labels[type];
    if(type==='cmos-nor'||type==='cmos-nand')return cmosLogic(doc,type);
    if(type==='precision-rectifier')return precisionRectifier(doc);
    if(type==='bridge-rectifier')return diodeBridge(doc);
    if(type==='half-adder'){
      const branch=doc.wires.find(w=>w.b==='M4:s');
      branch.offset=-145;
    }
    if(type==='common-source'){
      const hidden=new Set(['Rleak','Rref']);
      const hiddenGround=doc.wires.filter(w=>hidden.has(w.a.split(':')[0])&&w.b.endsWith(':g')).map(w=>w.b.split(':')[0]);
      hiddenGround.forEach(id=>hidden.add(id));
      doc.components=doc.components.filter(part=>!hidden.has(part.id));
      doc.wires=doc.wires.filter(w=>![w.a,w.b].some(pin=>hidden.has(pin.split(':')[0])));
      return doc;
    }
    const preampOut=doc.components.some(part=>part.id==='Upre')?preampStage(doc):null;
    if(doc.components.some(part=>part.id==='Csh1'))shaperStage(doc,preampOut);
    if(type==='detector-chain'||type==='noninverting')return finalStage(doc);
    if(!['diode-iv','half-wave','half-wave-rc','mos-iv','mos-amplifier','nmos-inverter','nmos-nor','nmos-nand','cmos-inverter'].includes(type))return doc;

    const hidden=new Set(['Rref','Rleak','Jout']);
    if(type==='cmos-inverter'||type==='mos-amplifier'&&params.RL===10e6)hidden.add('RL');
    doc.components=doc.components.filter(c=>c.type!=='G'&&!hidden.has(c.id));
    const parts=new Map(doc.components.map(c=>[c.id,c]));
    doc.wires=[];
    delete doc.nodeLabels;
    doc.sheetSchematic=true;
    const probes={...doc.probes};
    const place=(id,x,y,options)=>Object.assign(parts.get(id),{x,y},options);
    const path=(...pins)=>{
      for(let i=1;i<pins.length;i++)doc.wires.push({id:'S'+(doc.wires.length+1),a:pins[i-1],b:pins[i]});
    };
    const point=(x,y,type='J',junction=false)=>{
      const id=type==='J'?'JS'+doc.components.length:'GS'+doc.components.length;
      doc.components.push({...Free.component(type,id,x,y),schematicDecoration:true,schematicJunction:junction});
      return id+(type==='J'?':j':':g');
    };
    const ground=(pin,x,y)=>path(pin,point(x,y,'G'));
    const elbow=(x,y)=>point(x,y);
    const tee=(x,y)=>point(x,y,'J',true);

    if(type==='diode-iv'||type==='half-wave'||type==='half-wave-rc'){
      const characteristic=type==='diode-iv',filter=parts.has('C1'),external=parts.has('RL');
      place('V1',130,230);
      if(characteristic){
        place('R1',295,145);place('D1',465,230,{rotation:90});
        path('V1:p',elbow(130,145),'R1:a');
        path('R1:b',elbow(465,145),'D1:a');
        const common=tee(465,330);
        path('D1:b',common,elbow(130,330),'V1:n');
        ground(common,465,375);
      }else{
        place('D1',264,145);place('R1',filter?535:440,230,{rotation:90});
        const input=elbow(130,145);
        path('V1:p',input,'D1:a');
        const xR=parts.get('R1').x;
        const top=filter?tee(xR,145):elbow(xR,145),bottom=tee(xR,330);
        const bottomLeft=elbow(130,330);
        path('V1:n',bottomLeft);path('R1:a',top);
        path('R1:b',bottom);ground(bottom,xR,375);
        if(filter){
          place('C1',402,230,{rotation:90,schematicPolarized:true});
          const capTop=tee(402,145),capBottom=tee(402,330);
          path('D1:b',capTop,top);path(bottomLeft,capBottom,bottom);
          path(capTop,'C1:a');path('C1:b',capBottom);
          if(external){
            place('RL',685,230,{rotation:90});
            path(top,elbow(685,145),'RL:a');path(bottom,elbow(685,330),'RL:b');
          }
        }else{
          path('D1:b',top);path(bottomLeft,bottom);
        }
        probes.input=input;
      }
    }else if(type==='mos-iv'){
      place('V1',140,300);place('RG',270,215);place('M1',465,215);place('VDD',665,215);
      path('V1:p',elbow(140,215),'RG:a');
      if(parts.has('RM')){
        place('RM',370,320,{rotation:90});
        const gate=tee(370,215);
        path('RG:b',gate,'M1:g');path(gate,'RM:a');ground('RM:b',370,420);
      }else path('RG:b','M1:g');
      path('M1:d',elbow(489,125),elbow(665,125),'VDD:p');
      ground('V1:n',140,400);ground('M1:s',489,360);ground('VDD:n',665,315);
    }else if(type==='mos-amplifier'){
      place('V1',140,285);place('VG',140,465);place('RG',280,380);place('C1',280,200);
      place('M1',500,305);place('RD',524,130,{rotation:90});place('VDD',755,125);place('C2',665,220);
      const gate=tee(390,305),drain=tee(524,220);
      path('V1:p',elbow(140,200),'C1:a');path('C1:b',elbow(390,200),gate,'M1:g');
      path('VG:p',elbow(140,380),'RG:a');path('RG:b',elbow(390,380),gate);
      path('M1:d',drain,'RD:b');path(drain,'C2:a');
      path('RD:a',elbow(524,55),elbow(755,55),'VDD:p');
      ground('V1:n',140,350);ground('VG:n',140,555);ground('M1:s',524,405);ground('VDD:n',755,190);
      if(parts.has('RL')){
        place('RL',825,315,{rotation:90});
        path('C2:b',elbow(825,220),'RL:a');ground('RL:b',825,420);
      }else path('C2:b',elbow(765,220));
    }else{
      const cmos=type==='cmos-inverter',nand=type==='nmos-nand',nor=type==='nmos-nor';
      place('V1',205,nand?475:355);
      place('M1',465,nand?425:305);
      place('VDD',700,135);
      const gateY=parts.get('M1').y;
      const gate=elbow(205,gateY);
      path('V1:p',gate);ground('V1:n',205,parts.get('V1').y+100);
      ground('M1:s',489,gateY+105);ground('VDD:n',700,232);
      if(cmos){
        place('M2',465,150,{rotation:0,schematicFlipY:true});
        const input=tee(335,gateY);
        path(gate,input,'M1:g');path(input,elbow(335,150),'M2:g');
        path('M2:s',elbow(489,70),elbow(700,70),'VDD:p');
        const output=tee(489,228);
        path('M2:d',output,'M1:d');const end=elbow(570,228);path(output,end);probes.output=end;
      }else{
        path(gate,'M1:g');
        place('RD',489,130,{rotation:90});
        path('RD:a',elbow(489,65),elbow(700,65),'VDD:p');
        const output=tee(489,nand?189:220);
        path('RD:b',output,nand?'M3:d':'M1:d');
        const end=elbow(565,parts.get('RD').y+(nand?59:90));
        path(output,end);probes.output=end;
        if(nand){
          place('M3',465,248);place('V2',265,300);
          path('M3:s','M1:d');path('V2:p',elbow(265,248),'M3:g');ground('V2:n',265,377);
        }
        if(nor){
          place('M3',665,305,{schematicFlipX:true});place('V2',870,355);
          path(end,elbow(641,220),'M3:d');ground('M3:s',641,410);
          path('V2:p',elbow(870,305),'M3:g');ground('V2:n',870,455);
        }
      }
      if(nand||nor)doc.sheetProbes={'IN1':'V1:p','IN2':'V2:p',OUT:probes.output};
    }
    doc.probes=probes;
    return doc;
  }

  const hasModelDetails=(doc,type)=>Boolean(doc.benchSetup||doc.components.some(c=>['Rref','Rleak','Jout'].includes(c.id)||c.id==='RL'&&(type==='cmos-inverter'||type==='mos-amplifier'&&c.value===10e6)));
  return {layout,hasModelDetails};
});
