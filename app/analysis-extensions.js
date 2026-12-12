/* Guided analyses built on the existing circuit and solver. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./lab-model'),require('./free-model'));
  else root.LabAnalysisExtensions=factory(root.LabModel,root.FreeModel);
})(globalThis,function(L,F){
  'use strict';
  function mosFamily(p,levels,load=null,onProgress=()=>{}){
    if(p.type!=='mos-iv'||!Array.isArray(levels)||levels.length<3||levels.length>6||
      new Set(levels).size!==levels.length||levels.some(v=>!Number.isFinite(v)||v<0||v>20))
      throw Error('Indica da 3 a 6 tensioni di gate distinte fra 0 e 20 V.');
    if(load&&(!Number.isFinite(load.voltage)||load.voltage<=0||load.voltage>30||
      !Number.isFinite(load.resistance)||load.resistance<=0))
      throw Error('Per la retta di carico servono alimentazione (0–30 V) e resistenza positiva.');
    const doc=L.network(p,'mosOutput'),gate=doc.components.find(c=>c.id==='V1');
    const curves=levels.map((level,i)=>{
      Object.assign(gate.wave,{kind:'dc',level,dc:level});
      const result=F.dcSweep(doc,{onProgress:fraction=>onProgress((i+fraction)/levels.length)});
      return {gate:result.data[0].vin,current:result.data.map(row=>row.currents.M1)};
    });
    let point=null;
    if(load){
      const reference=L.network(p,'mosOutput');
      const current=x=>F.operatingPoint(reference,{VDD:x}).data[0].currents.M1;
      const residual=x=>current(x)-(load.voltage-x)/load.resistance;
      let a=reference.settings.dcStart,b=Math.min(load.voltage,reference.settings.dcStop);
      if(b>=a&&residual(a)<=0&&residual(b)>=0){
        for(let i=0;i<36;i++){const mid=(a+b)/2;if(residual(mid)>0)b=mid;else a=mid;}
        const x=(a+b)/2;point={x,current:current(x)};
      }
    }
    return {curves,load,point};
  }
  function bodeStages(p,data){
    if(p.type!=='detector-chain')throw Error('Confronto degli stadi disponibile per la catena completa.');
    const doc=L.network(p),frequencies=data.map(row=>row.x);
    const stages=[['pre','Upre:out'],['shaper','Csh2:a']].map(([key,pin])=>{
      const stage=F.clone(doc);
      stage.probes.output=pin;
      // Internal node voltages are read directly, while OUT retains the chosen instrument load and scaling.
      delete stage.settings.probeScaleOutput;
      return [key,F.bode(stage,{frequencies}).data];
    });
    return data.map((row,i)=>({...row,...Object.fromEntries(stages.flatMap(([key,points])=>[
      [key+'Db',points[i].db],[key+'Phase',points[i].phase]]))}));
  }
  return{mosFamily,bodeStages};
});
