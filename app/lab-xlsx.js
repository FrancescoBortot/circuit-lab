/* One printable summary per experience, with the original measurements below it. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./xlsx-workbook.js'),require('./lab-model.js'),require('./free-model.js'),require('./comparison-data.js'),require('./comparison-fits.js'),require('./measurements.js'),require('./lab-capture-model.js'));
  else root.LabXlsx=factory(root.XlsxWorkbook,root.LabModel,root.FreeModel,root.ComparisonData,root.ComparisonFits,root.LabMeasurements,root.LabCaptureModel);
})(globalThis,function(X,L,M,D,Fits,Measures,Capture){
  'use strict';
  const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',finite=Number.isFinite;
  const labels={time:'Transitorio',bode:'Risposta in frequenza',charge:'Linearità in carica',vtc:'Caratteristica di trasferimento',
    dc:'Scansione DC',diodeIV:'Caratteristica del diodo',mosOutput:'Caratteristica di uscita MOSFET',mosTransfer:'Caratteristica di trasferimento MOSFET'};
  const xLabels={time:'Tempo',bode:'Frequenza',charge:'Carica iniettata',vtc:'Ingresso',dc:'Sorgente',
    diodeIV:'Tensione sul diodo',mosOutput:'Tensione drain–source',mosTransfer:'Tensione gate–source'};
  const withUnit=(label,unit)=>unit?`${label} (${unit})`:label;
  const row=(cells=[],style=0,height,merges)=>({cells,style,height,merges});
  const widths=[26,14,10,9,3,14,13,13,13,13,13];
  const tableHeader=cells=>row(cells,8,24);
  const tableCell=(cells,height)=>row(cells,6,height);
  function experiences(doc,choice={}){
    const entries=choice.day?L.CATALOG.filter(c=>c.day===choice.day&&!c.group):
      L.CATALOG.filter(c=>c.id===(choice.experiment||doc.experiment));
    if(!entries.length)throw Error('Esperienza non disponibile.');
    return entries.map(entry=>({entry,configured:Boolean(doc.circuits[entry.type]),
      doc:entry.id===doc.experiment?doc:L.selectExperience(doc,entry.id)}));
  }
  function passive(value,unit){
    const abs=Math.abs(value);
    const scale=abs>=1e6?[1e6,'M']:abs>=1e3?[1e3,'k']:abs===0||abs>=1?[1,'']:
      abs>=1e-3?[1e-3,'m']:abs>=1e-6?[1e-6,'µ']:abs>=1e-9?[1e-9,'n']:[1e-12,'p'];
    return [value/scale[0],scale[1]+unit];
  }
  function components(circuit,configured,id){
    return circuit.components.filter(c=>!c.benchRole&&!c.schematicDecoration&&!['G','J'].includes(c.type)).map(c=>{
      const unit={R:'Ω',C:'F',L:'H',V:'V',I:'A'}[c.type];
      const idLabel=id==='rc'?({R1:'R',C1:'C',V1:'V₁'})[c.id]||c.id:c.id;
      const name=idLabel+' · '+M.NAMES[c.type];
      if(!configured)return [name,null,null];
      if(['R','C','L'].includes(c.type))return [name,...passive(c.value,unit)];
      if(unit){
        const w=c.wave,value=w.kind==='dc'?M.dcValue(c):w.kind==='pulse'||w.kind==='step'?w.level:w.vpp;
        const label=w.kind==='dc'?unit:w.kind==='pulse'||w.kind==='step'?unit:unit+'pp';
        return [name,value,label];
      }
      return [name,c.model||c.polarity||null,null];
    });
  }
  function benchRows(doc,entry){
    const items=doc.assemblyStudy?.records?.['guided:'+entry.id]?.items||{};
    const measurements=Object.entries(items).flatMap(([key,item])=>{
      if(!item.measured)return [];
      const label=key.replace(/^measurement:/,'').replace(/^part:/,'').replace(/^measure:/,'').replaceAll(':',' · ');
      const old=item.stale||item.stamp!==item.measured.stamp;
      return [[old?label+' (precedente)':label,item.measured.value,item.measured.unit]];
    });
    if(doc.experiment===entry.id&&L.semiconductor.logic(doc.circuits[entry.type])&&!Capture.truthVoltages(doc,entry.id)){
      const saved=doc.extraStudy?.records?.[entry.type];
      if(saved?.voltages)for(const [i,v] of saved.voltages.entries())if(finite(v))measurements.push(['Y al banco · riga '+(i+1),v,'V']);
    }
    return measurements.concat(Capture.bankRows(doc,entry.id));
  }
  function runs(doc,id){
    const study=doc.comparisonStudy;
    const records=Object.entries(study?.records||{}).filter(([key])=>key.startsWith(id+':'));
    const bases=[...new Set(records.map(([key])=>D.recordBase(key)))];
    return bases.flatMap(base=>{
      const candidates=records.filter(([key])=>D.recordBase(key)===base);
      const captured=candidates.filter(([key])=>Capture.isCapture(key));
      const active=candidates.find(([key])=>key===study.active?.[base]);
      const selected=active||candidates.at(-1);
      return (captured.length?[...captured,...(active&&!Capture.isCapture(active[0])?[active]:[])]:[selected])
       .map(([,run])=>run);
    });
  }
  function comparisonFit(run,points,f,observed,tasks){
    const settings=run.presentation?.fields;
    if(!settings?.['data-cmp-fit']||!['time','vtc','charge','diodeIV'].includes(f.kind))return null;
    const time=f.kind==='time',diode=f.kind==='diodeIV';
    const scale=time?D.X[f.xUnit]:f.kind==='charge'?D.X.pC:1;
    const fitOptions=Fits.savedOptions(run,scale),{from,to}=fitOptions;
    const input=points.flatMap(p=>{
      const y=observed(p);
      if(!time&&(p.x<from||diode&&y<=0))return [];
      return [{x:p.x,y:diode?Math.log(y):y,sigma:diode?p.sigma/y:p.sigma}];
    });
    if(time){
      const restore=fit=>({...fit,predict:x=>Fits.evaluate(fit,x)});
      if(tasks&&input.length>800)return tasks.run('fitObservations',{points:input,fitOptions}).then(restore);
      return restore(Fits.transient(input,fitOptions));
    }
    const fit=Measures.linearFit(input,to);
    return diode?{...fit,predict:x=>Math.exp(fit.predict(x))}:fit;
  }
  function trendMeasurement(group){
    const x=withUnit(group.xLabel,group.xUnit),y=withUnit(group.yLabel,group.yUnit);
    const head=group.series.flatMap(({label})=>[x,withUnit(label,group.yUnit),withUnit('σ',group.yUnit)]);
    const size=Math.max(...group.series.map(trace=>trace.points.length));
    const cells=Array.from({length:size},(_,i)=>group.series.flatMap(({points})=>{
      const p=points[i];
      return p?[p.x/group.xFactor,p.y,p.sigma??null]:[null,null,null];
    }));
    const series=group.series.map(({label,points},i)=>({label,points:true,column:i*3+1,xColumn:i*3,
      error:points.some(p=>finite(p.sigma))?i*3+2:undefined}));
    return {title:group.title,head,cells,plots:[{title:group.title,x,y,logX:group.logX,series,legend:true}]};
  }
  function measurement(run){
    const {points,format}=D.parse(run.raw,run.format),kind=format.kind;
    const settings=run.presentation?.fields||{},xScale=D.X[format.xUnit],yScale=D.Y[format.yUnit];
    const observed=p=>D.observedValue(kind,p);
    const x=withUnit(settings['data-cmp-graph-x']||xLabels[kind]||'Ascissa',format.xUnit);
    const y=withUnit(settings['data-cmp-graph-y']||D.channelLabel(format)||({
      bode:format.yUnit==='Ω'?'Modulo della transimpedenza':'Modulo del guadagno',charge:'Picco rispetto alla baseline',
      diodeIV:'Corrente del diodo',mosOutput:'Corrente di drain',mosTransfer:'Corrente di drain',vtc:'Uscita'
    }[kind]||'Tensione di uscita'),format.yUnit);
    const extra=[
      ['sigma',withUnit('σ',format.yUnit),yScale],['phase','Fase (°)',1],['phaseSigma','σ fase (°)',1],
      ['baseline',withUnit('Baseline',format.yUnit),yScale],['ch1','CH1 (V)',1],['ch2','CH2 (V)',1]
    ].filter(([key])=>points.some(p=>finite(p[key])));
    const index=key=>{const i=extra.findIndex(([k])=>k===key);return i<0?undefined:i+2;};
    const head=[x,y,...extra.map(([,label])=>label)];
    const original=kind==='charge'&&index('baseline')!==undefined;
    if(original)head.push(withUnit('Picco originale',format.yUnit));
    const amplitudes=kind==='bode'&&Array.isArray(format.captureAmplitudes)&&format.captureAmplitudes.length===2&&
     format.captureAmplitudes.every(unit=>D.xUnits('vtc').includes(unit));
    const ranges=format.captureRanges;
    const validRanges=Number.isInteger(ranges?.start)&&ranges.start>=2&&ranges.start<=12&&Array.isArray(ranges.labels)&&
      ranges.labels.length>=2&&ranges.labels.length<=5&&ranges.labels.every(label=>typeof label==='string'&&label.length<=40);
    const rawRows=amplitudes||validRanges?D.csvRows(run.raw,';').rows.slice(1):[];
    if(amplitudes)head.push(...format.captureAmplitudes.map((unit,i)=>withUnit(i?'Vpp OUT':'Vpp IN',unit)));
    if(validRanges)head.push(...ranges.labels);

    let fit;
    try{fit=comparisonFit(run,points,format,observed);}catch{ /* The acquisitions remain exportable. */ }
    const cells=points.map((p,i)=>[p.x/xScale,observed(p)/yScale,...extra.map(([key,,scale])=>finite(p[key])?p[key]/scale:null),...(original?[p.y/yScale]:[]),...(amplitudes?[5,6].map(col=>rawRows[i]?.[col]?.length?Number(rawRows[i][col]):null):[]),...(validRanges?ranges.labels.map((_,j)=>rawRows[i]?.[ranges.start+j]||null):[])]);
    const title=settings['data-cmp-graph-title']||run.name||labels[kind]||'Misure';
    const plots=[];
    const view=settings['data-cmp-bode-view'];
    if(kind!=='bode'||view!=='phase'||index('phase')===undefined)plots.push({title:kind==='bode'?title+' · Modulo':title,
      x,y,logX:kind==='bode',logY:kind==='diodeIV',
      series:[{label:'Misure',points:true,column:1,error:index('sigma')}]});
    if(kind==='bode'&&index('phase')!==undefined&&view!=='magnitude')plots.push({title:title+' · Fase',x,y:'Fase (°)',logX:true,
      series:[{label:'Misure',points:true,column:index('phase'),error:index('phaseSigma')}]});
    // Keep fitted points in a separate range to retain the selected interval and original sampling.
    const count=kind==='time'?181:kind==='diodeIV'?91:2;
    const curve=fit?Array.from({length:count},(_,i)=>{
      const x=fit.from+(fit.to-fit.from)*i/(count-1);
      return [x/xScale,fit.predict(x)/yScale];
    }):null;
    return {title,conditions:run.conditions,head,cells,plots,curve};
  }
  function sheet({entry,doc,configured},image){
    const name=((entry.step?entry.step+' ':'')+entry.name).replace(/[\[\]:*?\/\\]/g,' ').slice(0,31);
    const rows=[row(),row([entry.name],1,25,[[1,11]]),row(),row(['Componenti e sorgenti',null,null,null,null,'Schema elettrico'],[2,2,2,2,0,2,2,2,2,2,2],20,[[1,4],[6,11]]),
      tableHeader(['Elemento','Valore','Unità'])];
    for(const cells of components(L.circuit(doc),configured,entry.id))rows.push(tableCell(cells,18));
    const bench=benchRows(doc,entry);
    const scalarSigma=bench.some(reading=>finite(reading[4]));
    rows.push(row(),row(['Misure al banco'],[2,2,2,2],20,[[1,4]]),
      tableHeader(['Punto','Valore','Unità',...(scalarSigma||bench.some(reading=>reading[3])?['Scala']:[]),...(scalarSigma?['σ']:[])]));
    for(const cells of bench)rows.push(tableCell(cells,18));
    for(let i=bench.length;i<3;i++)rows.push(tableCell([null,null,null],18));
    while(rows.length<18)rows.push(row());
    for(const table of Capture.reportTables(doc,entry.id)){
      rows.push(row([table.title],2,20,[[1,11]]),tableHeader(table.head));
      for(const cells of table.rows)rows.push(tableCell(cells,18));
      if(table.note)rows.push(row([table.note],0,18,[[1,11]]));
      rows.push(row());
    }
    const charts=[];
    const comparisons=Capture.traceGroups(doc,entry.id),grouped=new Set(comparisons.flatMap(group=>group.records||[]));
    const groups=[...runs(doc,entry.id).map(run=>{
      const data=measurement(run);
      if(grouped.has(run)&&!run.presentation?.fields?.['data-cmp-fit'])data.plots=[];
      return data;
    }),...comparisons.map(trendMeasurement)];
    const plotted=groups.filter(group=>group.plots.length);
    rows.push(row(['Grafici delle misure raccolte'],2,20,[[1,11]]));
    const top=rows.length;
    for(const [i,group] of plotted.entries()){
      for(const [j,plot] of group.plots.entries()){
        const pair=group.plots.length===2;
        plot.box={x:pair&&j===1?6:1,y:top+i*16,endX:pair&&j===0?5:12,endY:top+i*16+15};
        charts.push(plot);
      }
    }
    const printEnd=top+Math.max(1,plotted.length)*16;
    while(rows.length<printEnd)rows.push(row());
    rows.push(row(),row(['Dati delle misure raccolte'],2,20,[[1,11]]));
    if(!groups.length){
      rows.push(tableHeader(['Ascissa','Misura','σ']));
      for(let i=0;i<4;i++)rows.push(tableCell([null,null,null]));
    }
    for(const group of groups){
      rows.push(row([group.title],4,18,[[1,11]]));
      if(group.conditions)rows.push(row([group.conditions],0,18,[[1,11]]));
      rows.push(tableHeader(group.head));
      const from=rows.length+1;
      for(const cells of group.cells)rows.push(tableCell(cells));
      const to=rows.length;
      for(const plot of group.plots)Object.assign(plot,{from,to});
      if(group.curve){
        rows.push(tableHeader(['Ascissa del fit','Fit']));
        const start=rows.length+1;
        for(const cells of group.curve)rows.push(tableCell(cells));
        group.plots[0].series.push({label:'Fit delle misure',column:1,range:{from:start,to:rows.length}});
      }
      rows.push(row());
    }
    const incomplete=Capture.partialTables(doc,entry.id);
    for(const group of incomplete){
      rows.push(row([group.title+' · letture'],4,18,[[1,11]]),tableHeader(group.head));
      for(const cells of group.rows)rows.push(tableCell(cells));
      rows.push(row());
    }
    const photos=Capture.photos(doc,entry.id).map(photo=>{
      const factor=Math.min(680/photo.width,340/photo.height,1),height=Math.round(photo.height*factor);
      rows.push(row([photo.title||photo.name],4,22,[[1,11]]));
      const y=rows.length;
      for(let i=0;i<Math.ceil(height*0.75/15)+1;i++)rows.push(row([null],6,15));
      return {...photo,name:photo.title||photo.name,width:Math.round(photo.width*factor),height,x:1,y,extension:'jpg'};
    });
    if(photos.length){
      const y=photos[0].y-1;
      rows.splice(y,0,row(['Foto e schermate'],2,20,[[1,11]]));
      for(const photo of photos)photo.y++;
    }
    const extended=photos.length>0||incomplete.length>0;
    return {name,widths,rows,charts,image,photos,printEnd:extended?rows.length:printEnd,multiPage:extended};
  }
  function describe(doc,{choice={},images={}}={}){
    return experiences(doc,choice).map(context=>sheet(context,images[context.entry.id]));
  }
  function fileName(choice){
    if(choice.day)return 'Quaderno-giornata-'+choice.day+'.xlsx';
    const name=L.CATALOG.find(c=>c.id===choice.experiment)?.name||'Circuit Lab';
    return 'Quaderno-'+(name.normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'')||'Circuit-Lab')+'.xlsx';
  }
  return {experiences,components,benchRows,runs,comparisonFit,labels,describe,build:(doc,options)=>X.build(describe(doc,options)),fileName,mime};
});
