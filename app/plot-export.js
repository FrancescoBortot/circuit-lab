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
  laboratory:{profile:'matplotlib',name:'Matplotlib (Python)',font:'DejaVu Sans, Arial, sans-serif',ink:'#171717',grid:'#d3d3d3',frame:'#161616',
    data:'#1f77b4',fit:'#e31717',model:'#117960',legendFrame:'#b2b2b2'},
  vtc:{profile:'root',name:'ROOT',font:'Helvetica, Arial, sans-serif',ink:'#111111',frame:'#111111',
    data:'#101010',fit:'#1414e8',model:'#df1616',legendFrame:'#111111'},
  monochrome:{profile:'root',name:'Stampa monocromatica',font:'Georgia, serif',ink:'#171717',frame:'#292929',
    data:'#161616',fit:'#161616',model:'#3c3c3c',reference:'#555555',legendFrame:'#666666',strongTitle:true,
    markers:{data:'circle',fit:'square',model:'triangle'},dashes:{fit:null,model:'12 5',reference:'2 4'},
    palette:['#202020','#282828','#3c3c3c','#444444','#4d4d4d','#555555','#5c5c5c','#666666'],
    patterns:[null,'14 5','4 4','12 4 2 4','2 5','7 4 2 4','18 5 4 5','4 3 2 3']},
  contrast:{profile:'matplotlib',name:'Contrasto cromatico',font:'Arial, sans-serif',ink:'#16263d',grid:'#ccd8e5',frame:'#526781',
    data:'#005c94',fit:'#983202',model:'#5e3896',reference:'#53687f',legendFrame:'#95a9c1',strongTitle:true,
    legendFill:'#f3f7fc',panel:'#f5f8fc',accent:'#006d81',
    markers:{data:'circle',fit:'diamond',model:'triangle'},dashes:{fit:null,model:'11 4 2 4',reference:'3 4'},
    palette:['#005c94','#983202','#5e3896','#006d61','#8f1f48','#574900','#315b76','#77371b']},
  dense:{profile:'matplotlib',name:'Dati fitti',font:'Arial, sans-serif',ink:'#203038',grid:'#dee8e7',frame:'#6a8583',
    data:'#13756e',fit:'#953d00',model:'#263c77',legendFrame:'#a5beba',panel:'#fbfdfc',
    pointOpacity:.5,errorOpacity:.26,pointSize:2.4,markers:{fit:'diamond',model:'triangle'},
    dashes:{fit:null,model:'9 5'}},
  diagnostic:{profile:'matplotlib',name:'Diagnostica del fit',font:'Arial, sans-serif',ink:'#292d45',grid:'#dce0eb',frame:'#636981',
    data:'#283d57',fit:'#62428c',model:'#985023',legendFrame:'#a8a3c4',accent:'#645082',panel:'#fbfbfe',
    pointSize:3.6,residualBands:['#e9ecf7','#d7dfef'],markers:{data:'circle',fit:'diamond',model:'triangle'},
    dashes:{fit:null,model:'10 5 2 5'}}
 };
 const controls=new WeakMap();
 const category=series=>series.role??(/fit/i.test(series.key)?'fit':series.points===true&&series.line===false?'data':'model');
 const categoryNames={data:'Dati',fit:'Fit',model:'Modello'};
 function traceColor(series,theme,index=0,total=1){
  if(!theme)return series.color||'#23324a';
  if(total>1&&category(series)==='model'){
   const palette=theme.palette??[theme.model,theme.fit,'#6e3d8d','#846400','#00687b','#6d3949','#365d99','#556530'];
   return palette[index%palette.length];
  }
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
 function addControls(button,withResiduals=false,describe=()=>null,editable=false){
  const group=document.createElement('details');
  group.className='plot-export-options';group.setAttribute('data-plot-export-options','');
  group.innerHTML='<summary>Opzioni grafico</summary><div>'+
    '<label>Stile <select aria-label="Stile del grafico" data-plot-style>'+
    Object.entries(themes).map(([id,theme])=>`<option value="${id}">${theme.name}</option>`).join('')+'</select></label>'+
    '<label>Dimensioni <select aria-label="Dimensioni del grafico" data-plot-layout><option value="standard">Standard</option><option value="screen">Schermo intero (16:9)</option></select></label>'+
    (withResiduals?'<label>Includi <select aria-label="Contenuto del grafico" data-plot-content><option value="plot">Solo grafico</option><option value="all" selected>Grafico e residui</option></select></label>':'')+
    '<fieldset data-plot-traces><legend>Tracce da scaricare</legend><div></div></fieldset>'+
    '<section class="plot-legend-settings"><label class="plot-export-check"><input type="checkbox" data-plot-legend checked> Mostra legenda</label>'+
    '<div data-plot-legend-settings><div class="plot-legend-layout">'+
    '<label>Titolo della legenda <input type="text" maxlength="70" data-plot-legend-title placeholder="Facoltativo"></label>'+
    '<label>Posizione <select data-plot-legend-position><option value="top">Sopra il grafico</option><option value="bottom">Sotto il grafico</option></select></label></div>'+
    '<fieldset data-plot-legend-items><legend>Voci e testo</legend><div></div></fieldset>'+
    '<fieldset data-plot-parameters><legend>Parametri e statistiche</legend><div></div></fieldset>'+
    '<label class="plot-legend-note">Nota in legenda <input type="text" maxlength="180" data-plot-legend-note placeholder="Facoltativa"></label></div></section></div>';
  const selected=new Map(),names=new Map(),design=new Map();
  if(editable){
   const details=document.createElement('details');details.className='plot-design';
   details.innerHTML='<summary>Design</summary><div>'+
    '<label>Traccia <select data-plot-design-target></select></label>'+
    '<label>Colore personalizzato <input type="checkbox" data-plot-custom-color></label>'+
    '<label>Colore <input type="color" data-plot-color value="#1f77b4" disabled></label>'+
    '<label>Spessore linea <input type="number" step="0.5" min="0.5" max="9" placeholder="Stile" data-plot-line-width></label>'+
    '<label>Tratteggio <select data-plot-dash><option value="">Stile</option><option value="solid">Continua</option><option value="dash">Tratteggiata</option><option value="dot">Punteggiata</option></select></label>'+
    '<label>Dimensione punto <input type="number" step="0.5" min="1" max="12" placeholder="Stile" data-plot-point-size></label>'+
    '<label>Forma punto <select data-plot-shape><option value="">Stile</option><option value="circle">Cerchio</option><option value="square">Quadrato</option><option value="diamond">Rombo</option><option value="triangle">Triangolo</option><option value="cross">Croce</option></select></label>'+
    '<button type="button" data-plot-design-reset>Ripristina questa traccia</button></div>';
   group.firstElementChild.nextElementSibling.append(details);
  }
  const field=name=>group.querySelector('[data-plot-'+name+']');
  function loadDesign(){
   const target=field('design-target');if(!target)return;
   const values=design.get(target.value)||{};
   const theme=themes[field('style').value]||themes.laboratory;
   field('custom-color').checked=Boolean(values.color);
   field('color').disabled=!values.color;
   field('color').value=values.color||theme[target.value.split(':').at(-1)]||theme.ink.replace(/^#111$/,'#111111');
   for(const name of ['line-width','point-size','dash','shape'])field(name).value=values[name]??'';
  }
  function choicesForDesign(entries){
   const target=field('design-target');if(!target)return;
   const signature=JSON.stringify(entries.map(([id,item])=>[id,item.label]));
   if(target.dataset.signature===signature)return;
   const previous=target.value;
   target.replaceChildren(...entries.map(([key,item])=>{
    const option=document.createElement('option');option.value=key;option.textContent=item.label;return option;
   }));
   if(entries.some(([key])=>key===previous))target.value=previous;
   else if(entries.length)target.value=entries[0][0];
   target.dataset.signature=signature;loadDesign();
  }
  function lists(spec){
   const {choices}=traceOptions(spec?.plots??[]);
   const legend=group.querySelector('[data-plot-legend]').checked!==false;
   const content=group.querySelector('[data-plot-content]')?.value!=='plot';
   const legendEntries=[...choices].filter(([key])=>selected.get('traces:'+key)!==false);
   if(content){
    const residualEntries=new Map();
    for(const item of spec?.plots??[])if(item.residual){
     for(const s of mainSeries(item))if(selected.get('traces:data')!==false&&selected.get('traces:'+category(s))!==false)
      residualEntries.set('residual:'+category(s),{label:s.label});
    }
    legendEntries.push(...residualEntries);
   }
   choicesForDesign(legendEntries);
   field('legend-settings').hidden=!legend;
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
     label.append(input,document.createTextNode(item.label));
     if(editable&&selector==='legend-items'){
      const row=document.createElement('div'),rename=document.createElement('input');
      row.className='plot-legend-entry';rename.type='text';rename.maxLength=100;
      rename.dataset.plotLegendName=key;rename.setAttribute('aria-label','Testo in legenda: '+item.label);
      rename.placeholder=item.label;rename.value=names.get(key)||'';
      row.append(label,rename);list.append(row);
     }else{
      if(selector==='parameters'){
       const value=document.createElement('span');value.className='plot-legend-value';value.textContent=item.text;
       label.replaceChild(value,label.lastChild);
      }
      list.append(label);
     }
    }
   }
  }
  controls.set(group,{lists,names,design,selected});
  group.querySelector('summary').addEventListener('click',()=>lists(describe()));
  group.addEventListener('toggle',()=>{if(group.open)lists(describe());});
  for(const event of ['input','change'])group.addEventListener(event,e=>{
   e.stopPropagation();
   if(e.target.dataset.plotChoice!==undefined)selected.set(e.target.dataset.plotChoice,e.target.checked);
   if(e.target.matches('[data-plot-legend],[data-plot-content],[data-plot-choice^="traces:"]'))lists(describe());
   if(e.target.dataset.plotLegendName!==undefined)names.set(e.target.dataset.plotLegendName,e.target.value.trim());
   const target=field('design-target');
   if(target){
    if(e.target===target||e.target===field('style'))loadDesign();
    if(e.target.closest('.plot-design')&&e.target!==target){
     const read=(name,min,max)=>field(name).value===''?undefined:Math.max(min,Math.min(max,Number(field(name).value)));
     field('color').disabled=!field('custom-color').checked;
     design.set(target.value,{color:field('custom-color').checked?field('color').value:undefined,
      'line-width':read('line-width',.5,9),'point-size':read('point-size',1,12),dash:field('dash').value,shape:field('shape').value});
    }
   }
   if(event==='change'||e.target.matches('[data-plot-legend-name],[data-plot-legend-title],[data-plot-legend-note]')||e.target.closest('.plot-design'))
    group.dispatchEvent(new Event('plot-export-change',{bubbles:true}));
  });
  field('design-reset')?.addEventListener('click',()=>{
   design.delete(field('design-target').value);loadDesign();group.dispatchEvent(new Event('plot-export-change',{bubbles:true}));
  });
  button.before(group);return group;
 }
 function capture(group){
  const {selected,names,design}=controls.get(group);
  return {selected:[...selected],names:[...names],design:[...design]};
 }
 function restore(group,state){
  const control=controls.get(group);
  for(const name of ['selected','names','design']){
   control[name].clear();
   if(Array.isArray(state?.[name]))for(const pair of state[name]){
    if(Array.isArray(pair)&&pair.length===2&&typeof pair[0]==='string')control[name].set(...pair);
   }
  }
  for(const list of group.querySelectorAll('fieldset>div'))delete list.dataset.keys;
 }
 function settings(group,spec){
  const control=controls.get(group);
  if(control&&spec)control.lists(spec);
  const options={style:group?.querySelector('[data-plot-style]')?.value||'laboratory',layout:group?.querySelector('[data-plot-layout]')?.value,
    includeResiduals:group?.querySelector('[data-plot-content]')?.value!=='plot',showLegend:group?.querySelector('[data-plot-legend]')?.checked!==false,
    legendTitle:group?.querySelector('[data-plot-legend-title]')?.value.trim(),legendNote:group?.querySelector('[data-plot-legend-note]')?.value.trim(),
    legendPosition:group?.querySelector('[data-plot-legend-position]')?.value};
  if(control){
   const inputs=selector=>[...group.querySelectorAll('[data-plot-'+selector+'] [data-plot-choice]')];
   const selected=selector=>new Set(inputs(selector).filter(input=>input.checked).map(input=>input.dataset.plotChoice.slice(selector.length+1)));
   if(inputs('traces').length)options.traces=selected('traces');
   if(inputs('legend-items').length)options.legendItems=selected('legend-items');
   options.legendNames=control.names;options.design=control.design;
   options.parameters=(spec?.parameters??[]).filter(p=>p&&selected('parameters').has(p.id));
  }
  return options;
 }
 const appearanceID=(s,scientific,residual)=>residual?'residual:'+category(s):traceID(s,scientific);
 const dashPattern={dash:'10 6',dot:'2 5'};
 function marker(x,y,r,shape,color){
  const node=document.createElementNS(ns,shape&&shape!=='circle'?'path':'circle');
  if(node.localName==='circle'){
   node.setAttribute('cx',x);node.setAttribute('cy',y);node.setAttribute('r',r);
  }else{
   const paths={square:`M${x-r} ${y-r}h${2*r}v${2*r}h${-2*r}Z`,
    diamond:`M${x} ${y-r}L${x+r} ${y} ${x} ${y+r} ${x-r} ${y}Z`,
    triangle:`M${x} ${y-r}L${x+r} ${y+r} ${x-r} ${y+r}Z`,
    cross:`M${x-r} ${y}h${2*r}M${x} ${y-r}v${2*r}`};
   node.setAttribute('d',paths[shape]);node.setAttribute('data-point-shape',shape);
   if(shape==='cross'){node.setAttribute('stroke',color);node.setAttribute('stroke-width',Math.max(1.6,r*.35));}
  }
  node.setAttribute('fill',shape==='cross'?'none':color);return node;
 }
 function appearance(s,theme,models,options,scientific,residual){
  const id=appearanceID(s,scientific,residual),values=options.design?.get(id)||{};
  const role=category(s),index=models.indexOf(s);
  const preset=models.length>1&&index>=0&&theme?.patterns?theme.patterns[index%theme.patterns.length]:
    Object.hasOwn(theme?.dashes??{},role)?theme.dashes[role]:theme?.profile==='root'&&role!=='reference'?null:s.dash;
  const dash=values.dash?dashPattern[values.dash]:preset;
  return {id,label:options.legendNames?.get(id)||s.label,color:values.color||traceColor(s,theme,models.indexOf(s),models.length),
   width:values['line-width'],size:values['point-size']??theme?.pointSize,shape:values.shape||theme?.markers?.[role],dash};
 }
 function selectedPlots(plots,options,theme){
  const {scientific}=traceOptions(plots);
  const items=plots.map(item=>{
   const {svg,plot,label='',note='',residual,xLabel,yLabel,xDisplay,yDisplay}=item;
   const [,,w,h]=(svg.getAttribute('viewBox')||'0 0 700 240').split(/\s+/).map(Number);
   const fullSeries=mainSeries(item);
   const hasData=!options.traces||options.traces.has('data');
   const series=fullSeries.filter(s=>!options.traces||(residual?hasData&&options.traces.has(category(s)):options.traces.has(traceID(s,scientific))));
   const ref=plot?.hasActiveReference?.()&&(!options.traces||options.traces.has('reference'))?plot.referenceTrace:null;
   const models=fullSeries.filter(s=>category(s)==='model');
   const legend=options.showLegend===false?[]:series
    .filter(s=>!options.legendItems||options.legendItems.has(appearanceID(s,scientific,residual)))
    .map(s=>({series:s,...appearance(s,theme,models,options,scientific,residual),
     errorBars:Boolean(s.sigmaKey&&plot?.data?.some(row=>Number.isFinite(row[s.key])&&row[s.sigmaKey]>0&&
      (!plot.config?.logY||row[s.key]>row[s.sigmaKey])))}));
   const referenceDesign=options.design?.get('reference');
   if(ref&&options.showLegend!==false&&(!options.legendItems||options.legendItems.has('reference')))legend.push({
    series:{label:ref.label},id:'reference',label:options.legendNames?.get('reference')||ref.label,
    color:referenceDesign?.color||ref.color,width:referenceDesign?.['line-width'],dash:referenceDesign?.dash?dashPattern[referenceDesign.dash]:'6 4'});
   return{svg,plot,series,label,note,residual,ref,legend,fullSeries,models,w,h,xLabel,yLabel,xDisplay,yDisplay};
  }).filter(item=>(!item.residual||options.includeResiduals!==false)&&
    (item.series.length||item.ref||(!options.traces&&!item.fullSeries.length&&!item.plot)));
  if(!items.length)throw Error('Seleziona almeno una traccia da scaricare.');
  return {items,scientific};
 }
 function sharesAxis(main,residual){
  return Boolean(main?.plot&&!main.residual&&residual?.residual&&residual.plot&&
   main.plot.config.xUnit===residual.plot.config.xUnit&&Boolean(main.plot.config.logX)===Boolean(residual.plot.config.logX));
 }
 function bandsFor(item,theme){return item.plot?.config.residual&&item.plot.config.plainY?theme?.residualBands:null;}
 function build(plots,title,options={}){
  const root=document.createElementNS(ns,'svg'),theme=themes[options.style],screen=options.layout==='screen';
  const {items,scientific}=selectedPlots(plots,options,theme);
  const compact=Boolean(theme&&options.compactReport&&!screen);
  const stack=items.length>1&&items.every(item=>!item.residual);
  const width=compact?760:screen?1920:theme?1120:Math.max(640,...items.map(p=>p.w));
  if(theme)root.dataset.plotStyle=['laboratory','vtc'].includes(options.style)?theme.profile:options.style;
  root.setAttribute('role','img');root.setAttribute('aria-label',title);
  let y=compact?7:screen?34:29;
  const font=theme?.font||'Arial, sans-serif';
  const measure=typeof CanvasRenderingContext2D==='function'?document.createElement('canvas').getContext('2d'):null;
  function textWidth(value,size,bold=false){
   if(!measure)return Array.from(value).length*size*.73;
   measure.font=(bold?'600 ':'')+size+'px '+font;
   return measure.measureText(value).width;
  }
  function text(value,x,top,size=13,{center=false,bold=false}={}){
   const node=document.createElementNS(ns,'text');
   node.setAttribute('x',x);node.setAttribute('y',top);
   node.setAttribute('font-size',size);node.setAttribute('fill',theme?.ink||'#23324a');
   if(center)node.setAttribute('text-anchor','middle');
   if(bold)node.setAttribute('font-weight','600');
   node.textContent=value;root.append(node);
  }
  function lines(value,size,space=width-36,bold=false){
   const wrapped=[];let row='';
   for(const word of String(value).trim().split(/\s+/)){
    const candidate=row?row+' '+word:word;
    if(textWidth(candidate,size,bold)<=space){row=candidate;continue;}
    if(row){wrapped.push(row);row='';}
    for(const glyph of word){
     if(row&&textWidth(row+glyph,size,bold)>space){wrapped.push(row);row='';}
     row+=glyph;
    }
   }
   if(row)wrapped.push(row);
   return wrapped;
  }
  function wrap(value,size){for(const line of lines(value,size)){text(line,16,y,size);y+=size+6;}}
  const labelSize=screen?19:16,noteSize=screen?16:13,legendSize=compact?23:screen?21:17,legendStep=compact?28:screen?31:25;
  const titleSize=screen?34:23;
  const boldTitle=theme?.profile==='root'||Boolean(theme?.strongTitle);
  const alignLeft=Boolean(theme?.accent);
  for(const line of lines(title,titleSize,width-60,boldTitle)){
   text(line,alignLeft?30:width/2,y,titleSize,{center:!alignLeft,bold:boldTitle});y+=titleSize+7;
  }
  if(theme?.accent){
   const rule=document.createElementNS(ns,'path');rule.setAttribute('d',`M30 ${y-15}H${width-30}`);
   rule.setAttribute('stroke',theme.accent);rule.setAttribute('stroke-width','2');root.append(rule);y+=4;
  }
  function box(x,top,w,h,attribute){
   const rect=document.createElementNS(ns,'rect');
   rect.setAttribute(attribute,'');
   rect.setAttribute('x',x);rect.setAttribute('y',top);rect.setAttribute('width',w);rect.setAttribute('height',h);
   rect.setAttribute('fill',theme?.legendFill||'#fff');rect.setAttribute('stroke',theme?.legendFrame||'#a3afbf');
   rect.setAttribute('stroke-width',theme?.profile==='root'?'1.5':'1.2');
   if(theme?.profile==='matplotlib')rect.setAttribute('rx','5');
   root.append(rect);
  }
  const withLegend=options.showLegend!==false;
  const parameters=withLegend?(options.parameters??[]).flatMap(p=>lines(p.text,legendSize,width-92)):[];
  const heading=withLegend?lines(options.legendTitle||'',legendSize,width-92,true):[];
  const notes=withLegend?lines(options.legendNote||'',noteSize,width-92):[];
  const weights=items.map(item=>item.residual ? 0.47 : 1),totalWeight=weights.reduce((sum,value)=>sum+value,0);
  const unique=new Map();
  for(const item of items)for(const entry of item.legend){
   const key=JSON.stringify([entry.id,entry.label,entry.color,entry.dash,entry.shape]);
   const previous=unique.get(key);
   unique.set(key,previous?.errorBars&&!entry.errorBars?previous:entry);
  }
  const blocks=[];let row=[],used=0;
  for(const item of unique.values()){
   const labels=lines(item.label,legendSize,width-150);
   const w=Math.min(width-72,Math.max(134,67+Math.max(0,...labels.map(label=>textWidth(label,legendSize)))));
   if(row.length&&used+w>width-72){blocks.push(row);row=[];used=0;}
   row.push({...item,x:used,w,labels});used+=w;
  }
  if(row.length)blocks.push(row);
  const rowHeight=row=>Math.max(1,...row.map(item=>item.labels.length))*legendStep;
  const legendWidth=Math.min(width-60,Math.max(0,
   ...blocks.map(row=>row.reduce((sum,v)=>sum+v.w,0)),
   ...[...heading,...parameters,...notes].map(row=>textWidth(row,legendSize)))+28);
  const ruleSpace=blocks.length&&(parameters.length||notes.length)?12:0;
  const legendHeight=heading.length*legendStep+blocks.reduce((sum,row)=>sum+rowHeight(row),0)+
   parameters.length*legendStep+notes.length*(noteSize+6)+ruleSpace;
  function drawLegend(){
   if(!legendHeight)return;
   const left=(width-legendWidth)/2;
   box(left,y-5,legendWidth,legendHeight+18,'data-plot-legend-frame');y+=legendSize+1;
   for(const line of heading){text(line,left+14,y,legendSize,{bold:true});y+=legendStep;}
   for(const row of blocks){
    for(const {series:s,color,x,labels,width,size,shape,dash,errorBars} of row){
     const start=left+x+12,mid=y-5;
     if(s.line!==false){
      const line=document.createElementNS(ns,'path');
      line.setAttribute('d',`M${start} ${mid}h34`);
      line.setAttribute('stroke',color);line.setAttribute('stroke-width',String(width??3));
      if(dash)line.setAttribute('stroke-dasharray',dash);
      root.append(line);
     }
     if(errorBars){
      const bar=document.createElementNS(ns,'path');
      bar.setAttribute('d',`M${start+16} ${mid-8}v16m-4 -16h8m-8 16h8`);
      bar.setAttribute('stroke',color);bar.setAttribute('stroke-width','1.8');root.append(bar);
     }
     if(s.points)root.append(marker(start+16,mid,Math.min(9,size??(screen?5:4)),shape,color));
     labels.forEach((value,i)=>text(value,start+43,y+i*legendStep,legendSize));
    }
    y+=rowHeight(row);
   }
   if(ruleSpace){
    const rule=document.createElementNS(ns,'path');rule.setAttribute('d',`M${left+12} ${y-11}H${left+legendWidth-12}`);
    rule.setAttribute('stroke',theme?.legendFrame||'#a3afbf');rule.setAttribute('opacity','.55');root.append(rule);y+=ruleSpace;
   }
   for(const line of parameters){text(line,left+13,y,legendSize);y+=legendStep;}
   for(const line of notes){text(line,left+13,y,noteSize);y+=noteSize+6;}
   y+=24-legendSize;
  }
  const legendBelow=options.legendPosition==='bottom';
  if(!legendBelow)drawLegend();
  const reserved=items.reduce((sum,item)=>sum+14+lines(item.label,labelSize).length*(labelSize+6)+lines(item.note,noteSize).length*(noteSize+6),
   y+(legendBelow&&legendHeight?legendHeight+25:0));
  const minimumPlotHeight=145;
  const screenHeight=screen?Math.max(1080,reserved+minimumPlotHeight*items.length):null;
  for(const [index,item] of items.entries()){
   wrap(item.label,labelSize);
   const height=screen?minimumPlotHeight+(screenHeight-reserved-minimumPlotHeight*items.length)*weights[index]/totalWeight:
     theme&&item.plot?(compact?(item.residual?154:stack?205:220):(item.residual?220:510)):item.h*width/item.w;
   const resized=Boolean(item.plot&&theme&&item.plot.data.length);
   const next=items[index+1],previous=items[index-1],bands=bandsFor(item,theme);
   const sharedX=theme&&resized&&sharesAxis(item,next)&&
      (theme.residualBands||next.plot.view.every((value,i)=>Math.abs(value-item.plot.view[i])<1e-10*Math.max(1,Math.abs(value))));
   const view=theme?.residualBands&&sharesAxis(previous,item)?previous.plot.view:undefined;
   const copy=resized?item.plot.exportSVG(width,height,{profile:theme.profile,compactReport:compact,xDisplay:item.xDisplay,yDisplay:item.yDisplay,hideX:sharedX,view,bands,preview:options.preview,
    xLabel:item.xLabel,yLabel:item.yLabel,series:item.series,includeReference:Boolean(item.ref),includeGuides:!scientific||!options.traces||options.traces.has('data')}):item.svg.cloneNode(true);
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
     node.style.setProperty('font-size',compact?(node.matches('.axis-unit')?'25px':'22px'):node.matches('.axis-unit')?(screen?'23px':'18px'):(screen?'20px':'15px'));
     if(node.matches('.axis-unit')&&theme.profile==='root')node.style.setProperty('font-weight','600');
    }
    for(const node of copy.querySelectorAll('[data-plot-grid]')){if(theme.grid)node.style.setProperty('stroke',theme.grid);else node.remove();}
    for(const node of copy.querySelectorAll('[data-plot-tick],[data-plot-zero]')){
     node.style.setProperty('stroke',theme.ink);node.style.setProperty('stroke-width','1.2');
    }
    const clip=copy.querySelector('clipPath rect');
    if(clip){
     if(theme.panel){
      const surface=clip.cloneNode(false);surface.setAttribute('fill',theme.panel);copy.prepend(surface);
     }
     const frame=clip.cloneNode(false);frame.style.setProperty('fill','none');frame.style.setProperty('stroke',theme.frame);frame.style.setProperty('stroke-width',theme.profile==='root'?'1.7':'1.4');
     copy.append(frame);
    }
    const ref=copy.querySelector('.plot-ref-trace'),refDesign=options.design?.get('reference');
    if(ref&&refDesign){
     if(refDesign.color)ref.setAttribute('stroke',refDesign.color);
     if(refDesign['line-width'])ref.setAttribute('stroke-width',refDesign['line-width']);
     if(refDesign.dash){
      const pattern=dashPattern[refDesign.dash];
      if(pattern)ref.setAttribute('stroke-dasharray',pattern);else ref.removeAttribute('stroke-dasharray');
     }
    }
    [...copy.querySelectorAll('[data-plot-series]')].forEach((group,i)=>{
     const series=item.series[i];if(!series)return;
     const drawn=appearance(series,theme,item.models,options,scientific,item.residual);
     for(const path of group.querySelectorAll('path')){
      const error=path.hasAttribute('data-plot-error');
      path.style.setProperty('stroke',drawn.color);
      path.style.setProperty('stroke-width',error?(screen?'2.2':'1.8'):String(drawn.width??(screen?3.6:3)));
      if(error)path.style.setProperty('opacity',theme.errorOpacity??(theme.profile==='root'?'.92':'.78'));
      else if(drawn.dash)path.setAttribute('stroke-dasharray',drawn.dash);
      else path.removeAttribute('stroke-dasharray');
     }
     for(const dot of group.querySelectorAll('circle')){
      const r=drawn.size??Number(dot.getAttribute('r'));
      if(drawn.shape&&drawn.shape!=='circle'){
       const replacement=marker(Number(dot.getAttribute('cx')),Number(dot.getAttribute('cy')),r,drawn.shape,drawn.color);
       if(theme.pointOpacity)replacement.setAttribute('opacity',theme.pointOpacity);
       dot.replaceWith(replacement);
      }else{
       dot.setAttribute('r',String(r));dot.style.setProperty('fill',drawn.color);
       dot.style.setProperty('stroke-width',theme.profile==='root'?'1.1':'.9');
       if(theme.pointOpacity)dot.setAttribute('opacity',theme.pointOpacity);
      }
     }
     if(category(series)==='data'){
      if(theme.pointOpacity)group.parentElement.prepend(group);else group.parentElement.append(group);
     }
    });
   }
   for(const node of copy.querySelectorAll('[id$="-cursor"]'))node.remove();
   copy.setAttribute('x','0');copy.setAttribute('y',String(y));copy.setAttribute('width',String(width));copy.setAttribute('height',String(height));copy.removeAttribute('tabindex');root.append(copy);y+=height+(compact?5:14);wrap(item.note,noteSize);
  }
  if(legendBelow)drawLegend();
  const height=screenHeight??y;
  const artWidth=screen?height*16/9:width,left=(width-artWidth)/2;
  root.setAttribute('viewBox',`${left} 0 ${artWidth} ${height}`);
  root.setAttribute('width',String(width));root.setAttribute('height',String(screen?1080:height));root.style.fontFamily=font;
  const bg=document.createElementNS(ns,'rect');
  bg.setAttribute('x',left);bg.setAttribute('width',artWidth);bg.setAttribute('height',height);bg.setAttribute('fill','white');root.prepend(bg);return root;
 }
 function pythonSource(plots,title,options){
  const theme=themes[options.style];
  const {items,scientific}=selectedPlots(plots,options,theme);
  const markerCodes={circle:'o',square:'s',diamond:'D',triangle:'^',cross:'+'};
  const lineDash=value=>value?value.split(/\s+/).map(Number):[];
  const panels=items.map((item,index)=>{
   const plot=item.plot,config=plot.config;
   const usesRight=config.scope&&plot.splitY&&item.series.length>1;
   const axis=s=>usesRight?plot.axisFor(s):'A';
   const valid=y=>Number.isFinite(y)&&(!config.logY||y>0);
   const rows=plot.trajectory||plot.data;
   const series=item.series.map(s=>{
    const rendered=appearance(s,theme,item.models,options,scientific,item.residual);
    const points=rows.filter(row=>Number.isFinite(row.x)&&(!s.sparse||Object.hasOwn(row,s.key))).map(row=>{
     const y=row[s.key],u=row[s.sigmaKey];
     return [row.x,valid(y)?y:null,s.sigmaKey&&Number.isFinite(u)&&u>0&&valid(y)&&valid(y-u)?u:null];
    });
    return {points,label:rendered.label,color:rendered.color,line:s.line!==false,axis:axis(s),
     marker:s.points?markerCodes[rendered.shape]||'o':null,size:(rendered.size??4.2)*1.5,width:rendered.width??2.2,
     dash:lineDash(rendered.dash),legend:item.legend.some(entry=>entry.series===s)};
   });
   if(item.ref){
    const ref=item.ref,style=options.design?.get('reference')||{};
    const target=item.series.find(s=>s.key===ref.key)||item.series[0];
    series.push({points:ref.points.map(p=>[p.x,valid(p.y)?p.y:null,null]),label:options.legendNames?.get('reference')||ref.label,
     color:style.color||ref.color,axis:target?axis(target):'A',line:true,marker:null,size:4,width:style['line-width']??1.8,
     dash:lineDash(style.dash?dashPattern[style.dash]:'6 4'),legend:item.legend.some(entry=>entry.id==='reference')});
   }
   const showGuides=!scientific||!options.traces||options.traces.has('data');
   const shared=Boolean(theme?.residualBands&&sharesAxis(items[index-1],item));
   const view=shared?items[index-1].plot.view:plot.view;
   return {series,label:item.label,note:item.note,residual:Boolean(item.residual||config.residual),shared,bands:bandsFor(item,theme)||null,
    xUnit:config.xUnit||'',yUnit:config.yUnit||'',xLabel:item.xLabel||config.xLabel||'',yLabel:item.yLabel||config.yLabel||'',
    view:view.map(plot.fromDomain),logX:Boolean(config.logX),logY:Boolean(config.logY),guides:showGuides?config.guides||[]:[]};
  });
  return window.MatplotlibExport.source({title,plots:panels,wide:options.layout==='screen',grid:theme?.grid??null,
   panel:theme?.panel||'#ffffff',ticksInside:theme?.profile==='root',pointOpacity:theme?.pointOpacity??1,errorOpacity:theme?.errorOpacity??.85,
   legend:options.showLegend!==false,legendTitle:options.legendTitle||'',legendNote:options.legendNote||'',
   legendPosition:options.legendPosition||'top',parameters:(options.parameters??[]).map(item=>item.text)});
 }
 function showSource(spec,group){
  if(!spec)throw Error('Calcola prima un risultato attuale.');
  const options=settings(group,spec);
  window.SourceDialog.open('Codice del grafico',[
   {label:'Python · Matplotlib',extension:'.py',mime:'text/x-python;charset=utf-8',
    description:'Script con dati e incertezze incorporati. Richiede Python e Matplotlib. Personalizza gli assi, le curve e la legenda.',
    source:()=>pythonSource(spec.plots,spec.title,options)},
   {label:'SVG · XML',extension:'.svg',mime:'image/svg+xml;charset=utf-8',
    description:'Sorgente vettoriale dell’anteprima. Puoi modificarlo con un editor di testo o vettoriale.',
    source:()=>source(spec.plots,spec.title,options)}
  ],spec.name);
 }
 function addSourceButton(anchor,describe,group){
  const button=document.createElement('button');
  button.type='button';button.className='text-button plot-source-button';button.textContent='Codice grafico';
  button.addEventListener('click',()=>{try{showSource(describe(),group);}catch(error){window.circuitEditor.note(error.message,true);}});
  anchor.after(button);
  return button;
 }
 function source(plots,title,options){return new XMLSerializer().serializeToString(build(plots,title,options));}
 async function png(svg){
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
   return blob;
  }finally{URL.revokeObjectURL(url);}
 }
 async function savePNG(svg,name){
  window.circuitEditor.download(await png(svg),'image/png',name+'.png');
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
  const imageButton=document.getElementById(button),latexButton=document.createElement('button');
  latexButton.type='button';latexButton.className='text-button schematic-download';
  latexButton.id=free?'downloadFreeSchematicLatex':'downloadSchematicLatex';
  latexButton.textContent='LaTeX';latexButton.setAttribute('aria-label','Scarica lo schema in LaTeX');
  latexButton.title='Scarica lo schema CircuitikZ come file .tex';imageButton.after(latexButton);
  const imageMenu=window.StudentUI.actionDisclosure('Scarica','Scarica schema',[]);
  imageMenu.classList.add('action-disclosure-up');
  imageButton.before(imageMenu);imageMenu.lastElementChild.append(imageButton);imageButton.textContent='Immagine PNG';
  latexButton.addEventListener('click',()=>{
   const editor=window.circuitEditor;
   try{
    const snapshot=free?editor.snapshot():window.GuidedLab.snapshot();
    if(!snapshot)throw Error('Correggi i valori prima di scaricare lo schema.');
    const doc=JSON.parse(snapshot);
    if(free&&!doc.components.length)throw Error('Aggiungi almeno un componente prima di scaricare lo schema.');
    const stem=free?window.GuidedTrials.slug(doc.name,60):window.GuidedTrials.stem(doc,window.LabModel.CATALOG);
    editor.download(window.LatexExport.exportText(doc,{table:false}),'application/x-tex;charset=utf-8',stem+'-schema.tex');
   }catch(error){editor.note(error.message,true);}
  });
  imageButton.addEventListener('click',async()=>{
   const editor=window.circuitEditor;
   try{
    if(free?!editor.readFields():window.GuidedLab.snapshot()===null)throw Error('Correggi i valori prima di scaricare lo schema.');
    const doc=free?editor.doc:window.GuidedLab.document();
    const name=free?window.GuidedTrials.slug(doc.name,60):window.GuidedTrials.stem(doc,window.LabModel.CATALOG);
    const image=free?schematicImage(document.getElementById('freeCanvas')):window.GuidedLab.schematicForExport(doc);
    await savePNG(image,name+'-schema');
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
   const plots=[{svg:plot.svg,plot,series:config.series}];
   if(plot.phasePlot?.parentPlot===plot)plots.push({svg:plot.phasePlot.svg,plot:plot.phasePlot,series:plot.phasePlot.config.series,label:'Fase'});
   return {title,analysis,doc,plots};
  }
  const choices=addControls(svgButton,false,describe);
  pngButton.id=id;pngButton.className='text-button';pngButton.textContent='PNG';
  pngButton.setAttribute('aria-label','Scarica grafico PNG'+(free?' del circuito libero':''));
  svgButton.after(pngButton);
  const sourceButton=addSourceButton(pngButton,()=>{
   const spec=describe();
   if(spec)spec.name=free?'circuito-libero':window.GuidedTrials.stem(spec.doc,window.LabModel.CATALOG)+'-'+spec.analysis;
   return spec;
  },choices);
  const graphMenu=window.StudentUI.actionDisclosure('Scarica','Scarica grafico',[]);
  graphMenu.classList.add('plot-download-menu');
  const csvButton=document.getElementById(free?'freeCSV':'exportCSV');
  csvButton.before(graphMenu);
  graphMenu.lastElementChild.append(csvButton,choices,svgButton,pngButton,sourceButton);
  csvButton.textContent='Dati CSV';svgButton.textContent='Grafico SVG';pngButton.textContent='Grafico PNG';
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
  const editor=window.circuitEditor,plot=free?editor.plot:window.GuidedLab.outputPlot();
  const byId=id=>document.getElementById(id);
  const zoom=free?[[1/1.6,'Riduci grafico','−'],[1.6,'Ingrandisci grafico','+']].map(([factor,label,icon])=>{
   const button=document.createElement('button');button.type='button';button.className='icon-button';
   button.setAttribute('aria-label',label);button.title=label;button.textContent=icon;
   button.onclick=()=>{if(plot.data.length)plot.zoom(factor);};return button;
  }).concat(byId('freePlotFit')):[byId('plotOut'),byId('plotIn'),byId('plotFit')];
  plot.arrangeWorkspaceControls({zoom,download:graphMenu,openAnalysis:()=>{
   if(free){if(!editor.readFields())return;editor.panel='analysis';editor.showProperties(true);editor.renderInspector();}
   else if(!window.GuidedLab.focusPanel('analysis'))return;
   const detail=document.querySelector(free?'#freeInspectorContent [data-sim-details="precision"]':'#inspectorContent [data-analysis-precision]');
   if(detail)detail.open=true;
   const target=detail?.querySelector('summary')??byId(free?'freeInspectorTitle':'inspectorTitle');
   target.tabIndex=0;target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'});
  }});
 }
 for(const [id,workbench,residuals,csvIds] of [
  ['rcExportSVG','rcWorkbench',true,['rcExportSummary','rcExportPoints']],
  ['acExportSVG','acWorkbench',true,['acExportSummary','acExportPoints']],
  ['opSVG','opampWorkbench',true,['opCSV','opSummaryCSV']],
  ['psSVG','parameterWorkbench',false,['psCSV']]
 ]){
  const button=document.getElementById(id);
  if(button){
   const describe=()=>window[workbench]?.graphExport(),choices=addControls(button,residuals,describe);
   const code=addSourceButton(button,describe,choices);
   const csv=csvIds.map(name=>document.getElementById(name)),oldGroup=button.closest('.rc-file-exports');
   const menu=window.StudentUI.actionDisclosure('Scarica','Scarica risultati',[]);
   if(button.closest('.rc-footer'))menu.classList.add('action-disclosure-up');
   if(oldGroup)oldGroup.replaceWith(menu);else csv[0].before(menu);
   menu.lastElementChild.append(...csv,choices,button,code);
  }
 }
 window.PlotExport={build,source,save,savePNG,png,schematicImage,addControls,settings,parameter,downloadSVG,showSource,capture,restore};
})();
