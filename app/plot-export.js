/* Standalone graphics capture the displayed range, units, traces and legend. */
(() => {
 'use strict';
 const ns='http://www.w3.org/2000/svg';
 const plotStyles=['fill','stroke','stroke-width','stroke-dasharray','font-family','font-size','font-weight','opacity'];
 function copyStyles(original,clone,keys){
  const nodes=[original,...original.querySelectorAll('*')],copies=[clone,...clone.querySelectorAll('*')];
  nodes.forEach((node,i)=>{
   const style=getComputedStyle(node);
   for(const key of keys)copies[i].style.setProperty(key,style.getPropertyValue(key));
  });
 }
 const themes={
  laboratory:{profile:'matplotlib',name:'Matplotlib',font:'DejaVu Sans, Arial, sans-serif',ink:'#171717',grid:'#d3d3d3',frame:'#161616',
    data:'#1f77b4',fit:'#e31717',model:'#117960',legendFrame:'#b2b2b2'},
  vtc:{profile:'root',name:'ROOT',font:'Helvetica, Arial, sans-serif',ink:'#111',frame:'#111',
    data:'#101010',fit:'#1414e8',model:'#df1616',legendFrame:'#111'}
 };
 const controls=new WeakMap();
 const category=series=>series.role??(/fit/i.test(series.key)?'fit':series.points===true&&series.line===false?'data':'model');
 const categoryNames={data:'Dati',fit:'Fit',model:'Modello'};
 function traceColor(series,theme,index=0,total=1){
  if(!theme)return series.color||'#23324a';
  if(total>1&&category(series)==='model')return [theme.model,theme.fit,'#6e3d8d','#846400','#00687b','#6d3949','#365d99','#556530'][index%8];
  return theme[category(series)]||series.color||theme.ink;
 }
 function mainSeries(item){
  return (item.series??[]).filter(series=>series.visible!==false&&
    (!item.plot?.data||item.plot.data.some(row=>Number.isFinite(row[series.key])&&(!item.plot.config?.logY||row[series.key]>0))));
 }
 function traceOptions(plots){
  const main=plots.filter(item=>!item.residual);
  const scientific=main.some(item=>mainSeries(item).some(series=>['data','fit'].includes(category(series))));
  const choices=new Map();
  for(const item of main){
   for(const series of mainSeries(item)){
    const role=category(series);
    const id=scientific&&categoryNames[role]?role:'trace:'+series.key;
    choices.set(id,{label:scientific&&categoryNames[role]?categoryNames[role]:series.label});
   }
   if(item.plot?.hasActiveReference?.())choices.set('reference',{label:item.plot.referenceTrace.label});
  }
  return {scientific,choices};
 }
 function traceID(series,scientific){
  const role=category(series);
  return scientific&&categoryNames[role]?role:'trace:'+series.key;
 }
 function parameter(id,label,value,unit='',uncertainty){
  if(!Number.isFinite(value))return null;
  const format=v=>window.LabModel.format(v,unit,5);
  return {id,label,text:label+' = '+format(value)+(Number.isFinite(uncertainty)?' ± '+format(uncertainty):'')};
 }
 function addControls(button,withResiduals=false,describe=()=>null){
  const group=document.createElement('details');
  group.className='plot-export-options';group.setAttribute('data-plot-export-options','');
  group.innerHTML='<summary>Opzioni grafico</summary><div>'+
    '<label>Stile <select aria-label="Stile del grafico" data-plot-style><option value="laboratory">Matplotlib (Python)</option><option value="vtc">ROOT</option></select></label>'+
    '<label>Dimensioni <select aria-label="Dimensioni del grafico" data-plot-layout><option value="standard">Standard</option><option value="screen">Schermo intero (16:9)</option></select></label>'+
    (withResiduals?'<label>Includi <select aria-label="Contenuto del grafico" data-plot-content><option value="plot">Solo grafico</option><option value="all" selected>Grafico e residui</option></select></label>':'')+
    '<fieldset data-plot-traces><legend>Tracce da scaricare</legend><div></div></fieldset>'+
    '<label class="plot-export-check"><input type="checkbox" data-plot-legend checked> Mostra legenda</label>'+
    '<fieldset data-plot-legend-items><legend>Voci in legenda</legend><div></div></fieldset>'+
    '<fieldset data-plot-parameters><legend>Parametri in legenda</legend><div></div></fieldset></div>';
  const selected=new Map();
  function lists(spec){
   const {choices}=traceOptions(spec?.plots??[]);
   const legend=group.querySelector('[data-plot-legend]').checked!==false;
   const content=group.querySelector('[data-plot-content]')?.value!=='plot';
   const legendEntries=[...choices];
   if(content){
    const residualEntries=new Map();
    for(const item of spec?.plots??[])if(item.residual){
     for(const s of mainSeries(item))residualEntries.set('residual:'+category(s),{label:s.label});
    }
    legendEntries.push(...residualEntries);
   }
   for(const [selector,entries,checked] of [['traces',choices,true],['legend-items',legendEntries,true],
    ['parameters',new Map((spec?.parameters??[]).filter(Boolean).map(p=>[p.id,p])),false]]){
    const field=group.querySelector('[data-plot-'+selector+']'),list=field.querySelector('div');
    field.hidden=Array.from(entries).length===0||(selector!=='traces'&&!legend);
    const keys=Array.from(entries,([key,item])=>key+':'+item.label).join('|');
    if(list.dataset.keys===keys)continue;
    list.dataset.keys=keys;
    list.replaceChildren();
    for(const [key,item] of entries){
     const label=document.createElement('label'),input=document.createElement('input');
     input.type='checkbox';input.dataset.plotChoice=selector+':'+key;
     input.checked=selected.get(input.dataset.plotChoice)??checked;
     label.append(input,document.createTextNode(item.label));list.append(label);
    }
   }
  }
  controls.set(group,{describe,lists,selected});
  group.querySelector('summary').addEventListener('click',()=>lists(describe()));
  group.addEventListener('toggle',()=>{if(group.open)lists(describe());});
  for(const event of ['input','change'])group.addEventListener(event,e=>{
   e.stopPropagation();
   if(e.target.dataset.plotChoice!==undefined)selected.set(e.target.dataset.plotChoice,e.target.checked);
   if(e.target.matches('[data-plot-legend],[data-plot-content]'))lists(describe());
   if(event==='change')group.dispatchEvent(new Event('plot-export-change',{bubbles:true}));
  });
  button.before(group);return group;
 }
 function settings(group,spec){
  const control=controls.get(group);
  if(control&&spec)control.lists(spec);
  const options={style:group?.querySelector('[data-plot-style]')?.value||'laboratory',layout:group?.querySelector('[data-plot-layout]')?.value,
    includeResiduals:group?.querySelector('[data-plot-content]')?.value!=='plot',showLegend:group?.querySelector('[data-plot-legend]')?.checked!==false};
  if(control){
   const inputs=selector=>[...group.querySelectorAll('[data-plot-'+selector+'] input')];
   const selected=selector=>new Set(inputs(selector).filter(input=>input.checked).map(input=>input.dataset.plotChoice.slice(selector.length+1)));
   if(inputs('traces').length)options.traces=selected('traces');
   if(inputs('legend-items').length)options.legendItems=selected('legend-items');
   options.parameters=(spec?.parameters??[]).filter(p=>p&&selected('parameters').has(p.id));
  }
  return options;
 }
 function build(plots,title,options={}){
  const root=document.createElementNS(ns,'svg');
  const theme=themes[options.style];
  const screen=options.layout==='screen';
  const {scientific}=traceOptions(plots);
  const items=plots.map(item=>{
   const {svg,plot,label='',note='',residual,xLabel,yLabel}=item;
   const [,,w,h]=(svg.getAttribute('viewBox')||'0 0 700 240').split(/\s+/).map(Number);
   const fullSeries=mainSeries(item);
   const hasData=!options.traces||options.traces.has('data');
   const series=fullSeries.filter(s=>!options.traces||(residual?hasData&&options.traces.has(category(s)):options.traces.has(traceID(s,scientific))));
   const ref=plot?.hasActiveReference?.()&&(!options.traces||options.traces.has('reference'))?plot.referenceTrace:null;
   const models=fullSeries.filter(s=>category(s)==='model');
   const legend=options.showLegend===false?[]:series
    .map(s=>({series:s,color:traceColor(s,theme,models.indexOf(s),models.length)}))
    .filter(({series:s})=>!options.legendItems||options.legendItems.has(residual?'residual:'+category(s):traceID(s,scientific)));
   if(ref&&options.showLegend!==false&&(!options.legendItems||options.legendItems.has('reference')))legend.push({series:{label:ref.label,dash:'6 4'},color:ref.color});
   return{svg,plot,series,label,note,residual,ref,legend,fullSeries,models,w,h,xLabel,yLabel};
  }).filter(item=>(!item.residual||options.includeResiduals!==false)&&
    (item.series.length||item.ref||(!options.traces&&!item.fullSeries.length&&!item.plot)));
  if(!items.length)throw Error('Seleziona almeno una traccia da scaricare.');
  const width=screen?1920:theme?1120:Math.max(640,...items.map(p=>p.w));
  if(theme)root.dataset.plotStyle=theme.profile;
  let y=screen?34:29;
  function text(value,x,top,size=13,{center=false,bold=false}={}){
   const node=document.createElementNS(ns,'text');
   node.setAttribute('x',x);node.setAttribute('y',top);
   node.setAttribute('font-size',size);node.setAttribute('fill',theme?.ink||'#23324a');
   if(center)node.setAttribute('text-anchor','middle');
   if(bold)node.setAttribute('font-weight','600');
   node.textContent=value;root.append(node);
  }
  function lines(value,size){
   let line='';const wrapped=[];
   const capacity=Math.floor((width-32)/(size*.58));
   for(const word of value.split(/\s+/)){
    if(line&&(line+' '+word).length>capacity){wrapped.push(line);line='';}
    line+=(line?' ':'')+word;
   }
   if(line)wrapped.push(line);
   return wrapped;
  }
  function wrap(value,size){for(const line of lines(value,size)){text(line,16,y,size);y+=size+6;}}
  const labelSize=screen?19:16,noteSize=screen?16:13,legendSize=screen?21:17,legendStep=screen?31:25;
  const titleSize=screen?34:23;
  for(const line of lines(title,titleSize)){text(line,width/2,y,titleSize,{center:true,bold:theme?.profile==='root'});y+=titleSize+7;}
  function box(x,top,w,h,attribute){
   const rect=document.createElementNS(ns,'rect');
   rect.setAttribute(attribute,'');
   rect.setAttribute('x',x);rect.setAttribute('y',top);rect.setAttribute('width',w);rect.setAttribute('height',h);
   rect.setAttribute('fill','#fff');rect.setAttribute('stroke',theme?.legendFrame||'#a3afbf');
   rect.setAttribute('stroke-width',theme?.profile==='root'?'1.5':'1.2');
   if(theme?.profile==='matplotlib')rect.setAttribute('rx','5');
   root.append(rect);
  }
  const parameters=options.showLegend===false?[]:options.parameters??[];
  if(parameters.length){
   const x=22,w=width-44,heading=legendSize+7,data=parameters.flatMap(p=>lines(p.text,legendSize));
   box(x,y-8,w,heading+data.length*legendStep+10,'data-plot-parameters');
   text('Parametri',x+13,y+legendSize,legendSize,{bold:true});y+=heading+2;
   for(const line of data){text(line,x+13,y+legendSize,legendSize);y+=legendStep;}
   y+=13;
  }
  const weights=items.map(item=>item.residual ? 0.47 : 1),totalWeight=weights.reduce((sum,value)=>sum+value,0);
  function legendRows(legend){
   const rows=[];let row=[],used=0;
   for(const item of legend){
    const labels=lines(item.series.label,legendSize);
    const w=Math.min(width-72,Math.max(134,65+Math.max(0,...labels.map(label=>label.length))*legendSize*.61));
    if(row.length&&used+w>width-72){rows.push(row);row=[];used=0;}
    row.push({...item,x:used,w,labels});used+=w;
   }
   if(row.length)rows.push(row);
   return rows;
  }
  const rows=items.map(item=>legendRows(item.legend));
  const rowHeight=row=>Math.max(1,...row.map(item=>item.labels.length))*legendStep;
  const legendHeight=rows=>rows.length?rows.reduce((sum,row)=>sum+rowHeight(row),0)+25:0;
  const reserved=items.reduce((sum,item,index)=>sum+14+lines(item.label,labelSize).length*(labelSize+6)+lines(item.note,noteSize).length*(noteSize+6)+legendHeight(rows[index]),y);
  const minimumPlotHeight=145;
  const screenHeight=screen?Math.max(1080,reserved+minimumPlotHeight*items.length):null;
  for(const [index,item] of items.entries()){
   wrap(item.label,labelSize);
   const blocks=rows[index];
   if(blocks.length){
    const legendWidth=Math.max(...blocks.map(row=>row.reduce((sum,v)=>sum+v.w,0)))+16;
    const left=width-30-legendWidth;
    box(left,y-5,legendWidth,legendHeight(blocks)-10,'data-plot-legend-frame');y+=legendSize+1;
    for(const row of blocks){
     for(const {series:s,color,x,labels} of row){
      const start=left+x+12,mid=y-5;
      if(s.line!==false||s.sigmaKey){
       const line=document.createElementNS(ns,'path');
       const d=s.line===false&&s.sigmaKey?`M${start+16} ${mid-8}v16m-4 -16h8m-8 16h8`:`M${start} ${mid}h34`;
       line.setAttribute('d',d);line.setAttribute('stroke',color);line.setAttribute('stroke-width',s.line===false?'1.8':'3');
       if(s.dash&&(theme?.profile!=='root'||s.key==='target'))line.setAttribute('stroke-dasharray',s.dash);
       root.append(line);
      }
      if(s.points){
       const dot=document.createElementNS(ns,'circle');
       dot.setAttribute('cx',String(start+16));dot.setAttribute('cy',String(mid));
       dot.setAttribute('r',screen?'5':'4');dot.setAttribute('fill',color);root.append(dot);
      }
      labels.forEach((value,i)=>text(value,start+43,y+i*legendStep,legendSize));
     }
     y+=rowHeight(row);
    }
    y+=24-legendSize;
   }
   const height=screen?minimumPlotHeight+(screenHeight-reserved-minimumPlotHeight*items.length)*weights[index]/totalWeight:
     theme&&item.plot?(item.residual?220:510):item.h*width/item.w;
   const resized=Boolean(item.plot&&theme&&item.plot.data.length);
   const next=items[index+1],sharedX=theme&&resized&&next?.residual&&next.plot?.config.xUnit===item.plot.config.xUnit&&
      next.plot.view.every((value,i)=>Math.abs(value-item.plot.view[i])<1e-10*Math.max(1,Math.abs(value)));
   const copy=resized?item.plot.exportSVG(width,height,{profile:theme.profile,hideX:sharedX,xLabel:item.xLabel,yLabel:item.yLabel,series:item.series,includeReference:Boolean(item.ref),includeGuides:!scientific||!options.traces||options.traces.has('data')}):item.svg.cloneNode(true);
   const clones=[copy,...copy.querySelectorAll('*')];
   const ids=new Map(clones.filter(node=>node.id).map(node=>[node.id,'plot-'+index+'-'+node.id]));
   for(const clone of clones){
    if(clone.id)clone.id=ids.get(clone.id);
    const clip=clone.getAttribute('clip-path');
    if(clip)clone.setAttribute('clip-path',clip.replace(/url\(#([^)]*)\)/g,(value,id)=>ids.has(id)?'url(#'+ids.get(id)+')':value));
   }
   if(!resized)copyStyles(item.svg,copy,plotStyles);
   if(theme){
    for(const node of copy.querySelectorAll('text')){
     node.style.setProperty('fill',theme.ink);node.style.setProperty('font-family',theme.font);
     node.style.setProperty('font-size',node.matches('.axis-unit')?(screen?'23px':'18px'):(screen?'20px':'15px'));
     if(node.matches('.axis-unit')&&theme.profile==='root')node.style.setProperty('font-weight','600');
    }
    for(const node of copy.querySelectorAll('[data-plot-grid]')){if(theme.grid)node.style.setProperty('stroke',theme.grid);else node.remove();}
    for(const node of copy.querySelectorAll('[data-plot-tick],[data-plot-zero]')){
     node.style.setProperty('stroke',theme.ink);node.style.setProperty('stroke-width','1.2');
    }
    const clip=copy.querySelector('clipPath rect');
    if(clip){
     const frame=clip.cloneNode(false);frame.style.setProperty('fill','none');frame.style.setProperty('stroke',theme.frame);frame.style.setProperty('stroke-width',theme.profile==='root'?'1.7':'1.4');
     copy.append(frame);
    }
    [...copy.querySelectorAll('[data-plot-series]')].forEach((group,i)=>{
     const series=item.series[i];if(!series)return;
     const color=traceColor(series,theme,item.models.indexOf(series),item.models.length);
     for(const path of group.querySelectorAll('path')){
      const error=path.hasAttribute('data-plot-error');
      path.style.setProperty('stroke',color);
      path.style.setProperty('stroke-width',error?(screen?'2.2':'1.8'):(screen?'3.6':'3'));
      if(error)path.style.setProperty('opacity',theme.profile==='root'?'.92':'.78');
      if(!error&&theme.profile==='root'&&category(series)!=='reference')path.removeAttribute('stroke-dasharray');
     }
     for(const dot of group.querySelectorAll('circle')){
      dot.style.setProperty('fill',color);dot.style.setProperty('stroke-width',theme.profile==='root'?'1.1':'.9');
     }
     if(category(series)==='data')group.parentElement.append(group);
    });
   }
   for(const node of copy.querySelectorAll('[id$="-cursor"]'))node.remove();
   copy.setAttribute('x','0');copy.setAttribute('y',String(y));copy.setAttribute('width',String(width));copy.setAttribute('height',String(height));copy.removeAttribute('tabindex');root.append(copy);y+=height+14;wrap(item.note,noteSize);
  }
  const height=screenHeight??y;
  root.setAttribute('viewBox',`0 0 ${width} ${height}`);root.setAttribute('width',String(width));root.setAttribute('height',String(height));root.style.fontFamily=theme?.font||'Arial, sans-serif';
  const bg=document.createElementNS(ns,'rect');bg.setAttribute('width','100%');bg.setAttribute('height','100%');bg.setAttribute('fill','white');root.prepend(bg);return root;
 }
 function source(plots,title,options){return new XMLSerializer().serializeToString(build(plots,title,options));}
 async function savePNG(svg,name){
  const markup=new XMLSerializer().serializeToString(svg);
  const url=URL.createObjectURL(new Blob([markup],{type:'image/svg+xml'}));
  try{
   const img=new Image();
   await new Promise((resolve,reject)=>{
    img.onload=resolve;
    img.onerror=()=>reject(Error('Impossibile leggere l’immagine da esportare.'));
    img.src=url;
   });
   const canvas=document.createElement('canvas');
   const width=Number(svg.getAttribute('width')),height=Number(svg.getAttribute('height'));
   const scale=Math.min(2,4096/Math.max(width,height));
   canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
   const ctx=canvas.getContext('2d');
   if(!ctx)throw Error('Esportazione PNG non disponibile.');
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
   if(!blob)throw Error('Esportazione PNG non riuscita.');
   window.circuitEditor.download(blob,'image/png',name+'.png');
  }finally{URL.revokeObjectURL(url);}
 }
 async function save(plots,title,name,format='png',options){
  const svg=build(plots,title,options);
  if(format==='svg'){window.circuitEditor.download(new XMLSerializer().serializeToString(svg),'image/svg+xml',name+'.svg');return;}
  await savePNG(svg,name);
 }
 function schematicImage(svg){
  const scene=svg.querySelector('#diagramScene'),base=scene||svg;
  const groups=[...base.children].filter(el=>!el.matches('defs,rect,.free-selection-box,.pending-wire,.measurement-probe-markers'));
  if(!groups.length)throw Error('Aggiungi almeno un componente prima di scaricare lo schema.');
  const transform=base.getCTM().inverse();
  const corners=groups.flatMap(el=>{
   const {x,y,width,height}=el.getBBox(),matrix=transform.multiply(el.getCTM());
   return [[x,y],[x+width,y],[x,y+height],[x+width,y+height]].map(([u,v])=>new DOMPoint(u,v).matrixTransform(matrix));
  });
  const left=Math.floor(Math.min(...corners.map(p=>p.x)))-24,top=Math.floor(Math.min(...corners.map(p=>p.y)))-24;
  const width=Math.ceil(Math.max(...corners.map(p=>p.x)))-left+24,height=Math.ceil(Math.max(...corners.map(p=>p.y)))-top+24;
  const root=document.createElementNS(ns,'svg');
  root.setAttribute('viewBox',`${left} ${top} ${width} ${height}`);
  root.setAttribute('width',String(width));root.setAttribute('height',String(height));
  const bg=document.createElementNS(ns,'rect');
  for(const [key,value] of Object.entries({x:left,y:top,width,height,fill:'white'}))bg.setAttribute(key,value);
  root.append(bg);
  for(const group of groups){
   const copy=group.cloneNode(true);
   copyStyles(group,copy,[...plotStyles,'fill-opacity','stroke-opacity','stroke-linejoin','stroke-linecap','font-style','text-anchor','paint-order','text-decoration']);
   if(copy.matches('.part-hit,.component-selection,.wire-hit,.terminal-hit'))continue;
   copy.querySelectorAll('.part-hit,.component-selection,.wire-hit,.terminal-hit').forEach(el=>el.remove());
   root.append(copy);
  }
  return root;
 }
 for(const [button,free] of [['downloadSchematic',false],['downloadFreeSchematic',true]]){
  document.getElementById(button).addEventListener('click',async()=>{
   const editor=window.circuitEditor;
   try{
    if(free?!editor.readFields():window.GuidedLab.snapshot()===null)throw Error('Correggi i valori prima di scaricare lo schema.');
    const svg=document.getElementById(free?'freeCanvas':document.getElementById('realSchematic').hasAttribute('hidden')?'schematic':'realSchematic');
    const name=free?window.GuidedTrials.slug(editor.doc.name,60):window.GuidedTrials.stem(window.GuidedLab.document(),window.LabModel.CATALOG);
    await savePNG(schematicImage(svg),name+'-schema');
   }catch(error){editor.note(error.message,true);}
  });
 }
 function downloadSVG(spec,dialog,download){
  try{
   const options=settings(dialog.querySelector('[data-plot-export-options]'),spec);
   download(source(spec.plots,spec.title,options),'image/svg+xml',spec.name+'.svg');
  }catch(error){window.circuitEditor.note(error.message,true);}
 }
 for(const [anchor,id,free]of [['exportSVG','exportPNG',false],['freeSVG','freePNG',true]]){
  const svgButton=document.getElementById(anchor),pngButton=document.createElement('button');
  function describe(){
   const editor=window.circuitEditor;
   const doc=free?editor?.doc:window.GuidedLab.document();
   if(!doc)return null;
   const analysis=free?doc.settings.analysis:doc.analysis;
   const plot=free?editor?.plot:window.GuidedLab.outputPlot?.();
   const config=free?(editor.result&&!editor.busy&&!editor.fieldError&&editor.lastPlotAnalysis===analysis?plot.config:null):window.GuidedLab.plotSnapshot();
   if(analysis==='op'||!config?.data?.length)return null;
   const title=doc.name+' · '+({time:'Transitorio',bode:'Bode',dc:'Scansione DC',vtc:'VTC',xy:'VTC · V_out rispetto a V_in',charge:'Caratteristica in carica',diodeIV:'Caratteristica del diodo',mosOutput:'Curva Iᴅ–Vᴅₛ',mosTransfer:'Curva Iᴅ–Vɢₛ'}[analysis]||'Analisi');
   return {title,analysis,doc,plots:[{svg:document.getElementById(free?'freePlot':'plot'),plot,series:config.series}]};
  }
  const choices=addControls(svgButton,false,describe);
  pngButton.id=id;pngButton.className='text-button';pngButton.textContent='PNG';
  pngButton.setAttribute('aria-label','Scarica grafico PNG'+(free?' del circuito libero':''));
  svgButton.after(pngButton);
  async function exportPlot(format){
   const editor=window.circuitEditor;
   try{
    if(free?!editor.readFields():window.GuidedLab.snapshot()===null)throw Error('Correggi i valori prima di esportare.');
    const spec=describe();
    if(!spec)throw Error('Calcola prima un risultato attuale.');
    const name=format==='png'?'circuit-lab-grafico':free?'circuito-libero':window.GuidedTrials.stem(spec.doc,window.LabModel.CATALOG)+'-'+spec.analysis;
    await save(spec.plots,spec.title,name,format,settings(choices,spec));
   }catch(error){editor.note(error.message,true);}
  }
  svgButton.addEventListener('click',()=>exportPlot('svg'));
  pngButton.addEventListener('click',()=>exportPlot('png'));
 }
 for(const [id,workbench,residuals] of [['rcExportSVG','rcWorkbench',true],['acExportSVG','acWorkbench',true],['opSVG','opampWorkbench',true],['psSVG','parameterWorkbench',false]]){
  const button=document.getElementById(id);
  if(button)addControls(button,residuals,()=>window[workbench]?.graphExport());
 }
 window.PlotExport={build,source,save,addControls,settings,parameter,downloadSVG};
})();
