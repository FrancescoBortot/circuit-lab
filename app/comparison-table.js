/* The table is a presentation of the saved observations and the current comparison. */
(() => {
 'use strict';
 const ns='http://www.w3.org/2000/svg';
 const styles={
  academic:{name:'Accademica',font:'Georgia, serif',background:'#fff',text:'#191919',muted:'#505050',accent:'#262626',head:'#fff',headText:'#191919',rule:'#333'},
  bands:{name:'Bande',font:'Arial, sans-serif',background:'#fff',text:'#183733',muted:'#426460',accent:'#174a44',head:'#174a44',headText:'#fff',band:'#eaf4f1',rule:'#adcbc4'},
  grid:{name:'Griglia',font:'Arial, sans-serif',background:'#fffdf8',text:'#382b26',muted:'#685b54',accent:'#893d28',head:'#f8e6d9',headText:'#48291e',band:'#fffaf3',rule:'#b38f7c'},
  focus:{name:'Misure in evidenza',font:'Arial, sans-serif',background:'#fff',text:'#26344a',muted:'#536781',accent:'#193a63',
    head:'#eef3f8',headText:'#213b5b',rule:'#ccd8e5',focus:'#e4f0fb',focusHead:'#d0e4f6',focusInk:'#0e3c66'},
  compact:{name:'Compatta A4',font:'Arial, sans-serif',background:'#fff',text:'#20282a',muted:'#4a5b5e',accent:'#28545a',
    head:'#f0f5f4',headText:'#23494e',rule:'#bed0ce',compact:true},
  checks:{name:'Verifica degli scarti',font:'Arial, sans-serif',background:'#fff',text:'#28283d',muted:'#53516c',accent:'#43396c',
    head:'#eeedf6',headText:'#39305d',band:'#f8f7fb',rule:'#cbc7dc',attention:'#fae6c6',attentionInk:'#642f0a'}
 };
 const fallback=new Intl.NumberFormat('it-IT',{maximumSignificantDigits:7,useGrouping:false});
 const decimal=text=>text.replace('.',',').replace(/^-(?=0(?:,0+)?(?:e[+-]?\d+)?$)/,'').replace(/^-(?=\d)/,'−');
 function formatMeasurement(value,uncertainty,digits){
  if(!Number.isFinite(value))return {value:'—',uncertainty:'—'};
  if(!(Number.isFinite(uncertainty)&&uncertainty>0))return {value:fallback.format(value),uncertainty:uncertainty===0?'0':'—'};
  const scientific=uncertainty.toExponential(digits-1),[mantissa,exp]=scientific.split('e'),exponent=Number(exp);
  // A carry such as 0.0999 → 0.10 also changes the position of the final rounded digit.
  const places=digits-1-exponent;
  const magnitude=Math.max(Math.abs(value),uncertainty);
  const scientificScale=magnitude>=1e8||magnitude<1e-4||places>9;
  const scale=scientificScale?Math.max(-308,Math.min(308,Math.floor(Math.log10(magnitude)))):0;
  const scaledPlaces=places+scale;
  if(scaledPlaces>16)return {value:decimal(value.toExponential(15)),uncertainty:decimal(scientific)};
  const suffix=scientificScale?'e'+(scale>=0?'+':'')+scale:'';
  const rounded=n=>{
   if(scaledPlaces>=0)return decimal(n.toFixed(scaledPlaces))+suffix;
   const quantum=10**-scaledPlaces;
   return decimal((Number((n/quantum).toFixed(0))*quantum).toFixed(0))+suffix;
  };
  return {value:rounded(value/10**scale),
   uncertainty:digits===1&&exponent>0?decimal(scientific):rounded(Number(mantissa)*10**(exponent-scale))};
 }
 function wrap(value,limit){
  const result=[];let line='';
  for(const word of String(value??'').trim().split(/\s+/)){
   const chars=Array.from(word);
   if(line&&line.length+chars.length+1>limit){result.push(line);line='';}
   while(chars.length>limit)result.push(chars.splice(0,limit).join(''));
   if(chars.length)line+=(line?' ':'')+chars.join('');
  }
  if(line)result.push(line);
  return result;
 }
 function tableColumns(spec,options){
  const compact=styles[options.style]?.compact,yLabel=options.yLabel||'Misura';
  return [[options.xLabel||'Ascissa',spec.xUnit],[compact?yLabel+' ± '+(options.uLabel||'u'):yLabel,spec.yUnit],
   ...(!compact&&options.uncertainty!==false?[[options.uLabel||'Incertezza standard',spec.yUnit]]:[]),
   ...(options.fit?[['Fit',spec.yUnit]]:[]),...(options.model?[['Modello',spec.yUnit]]:[]),
   ...(options.residual?[['Scarto dal modello / u','']]:[]),
   ...(options.phase?[['Fase','°'],...(options.phaseUncertainty===false?[]:[[options.phaseULabel||'u fase','°']]),
    ...(options.phaseModel===false?[]:[['Modello di fase','°'],['Scarto di fase / u','']])]:[]),
   ...(options.status?[['Stato del confronto','']]:[]),...(options.extra||[]).map(({label,unit})=>[label,unit])];
 }
 function tableCells(row,{xScale,yScale},options){
  const m=formatMeasurement((row.observed??row.y)/yScale,row.sigma/yScale,options.digits);
  const optional=(value,scale=1)=>Number.isFinite(value)?fallback.format(value/scale):'—';
  const observed=styles[options.style]?.compact?
   [m.uncertainty==='—'?m.value:m.value+' ± '+m.uncertainty]:[m.value,...(options.uncertainty===false?[]:[m.uncertainty])];
  const phase=options.roundPhase?formatMeasurement(row.phase??0,row.phaseSigma,options.digits):null;
  const phaseValue=phase&&Number.isFinite(row.phase)?phase.value:optional(row.phase);
  const fitValue=options.roundFit&&Number.isFinite(row.estimated)&&row.sigma>0?
   formatMeasurement(row.estimated/yScale,row.sigma/yScale,options.digits).value:optional(row.estimated,yScale);
  return [fallback.format(row.x/xScale),...observed,
   ...(options.fit?[fitValue]:[]),...(options.model?[optional(row.theory,yScale)]:[]),
   ...(options.residual?[optional(row.z)]:[]),
   ...(options.phase?[phaseValue,...(options.phaseUncertainty===false?[]:[phase?.uncertainty??optional(row.phaseSigma)]),
    ...(options.phaseModel===false?[]:[optional(row.phaseTheory),optional(row.phaseZ)])]:[]),
   ...(options.status?[row.residualStatus||row.status||'—']:[]),
   ...(options.extra||[]).map(({key,scale})=>optional(row[key],scale))];
 }
 function reportData(spec,options){
  return {head:tableColumns(spec,options).map(([label,unit])=>unit?label+' ('+unit+')':label),
   rows:spec.rows.map(row=>tableCells(row,spec,options).map(value=>value==='—'?'':value))};
 }
 const threshold=options=>Number.isFinite(options.threshold)&&options.threshold>0?options.threshold:2;
 const isMarked=(row,options)=>options.style==='checks'&&options.residual&&Number.isFinite(row.z)&&Math.abs(row.z)>=threshold(options);
 const thresholdNote=options=>options.style==='checks'&&options.residual?
  'Celle in evidenza per |scarto / u| ≥ '+fallback.format(threshold(options))+'.':'';
 function build(spec,options){
  const {rows}=spec,theme=styles[options.style]||styles.academic;
  const perPage=options.perPage,total=Math.max(1,Math.ceil(rows.length/perPage)),page=Math.min(total,Math.max(1,options.page));
  const offset=(page-1)*perPage,points=rows.slice(offset,offset+perPage);
  const columns=tableColumns(spec,options);
  const width=theme.compact?794:Math.max(760,columns.length*174+72),margin=34,span=(width-2*margin)/columns.length;
  const svg=document.createElementNS(ns,'svg');
  const title=options.title||spec.title;
  svg.setAttribute('role','img');svg.setAttribute('aria-label','Tabella di '+title);
  svg.setAttribute('font-family',theme.font);svg.setAttribute('data-table-style',options.style);
  function node(tag,attrs,parent=svg){
   const el=document.createElementNS(ns,tag);
   for(const [key,value] of Object.entries(attrs))el.setAttribute(key,String(value));
   parent.append(el);return el;
  }
  function text(value,x,y,{size=15,color=theme.text,weight=400,align='start',space=width-2*margin}={}){
   const el=node('text',{x,y,fill:color,'font-size':size,'font-weight':weight,'text-anchor':align});
   if(Array.from(value).length*size*.73>space){
    el.setAttribute('textLength',space);el.setAttribute('lengthAdjust','spacingAndGlyphs');
   }
   el.textContent=value;
  }
  function rule(y,stroke=theme.rule,thickness=1){node('path',{d:`M${margin} ${y}H${width-margin}`,stroke,'stroke-width':thickness});}
  let y=40;
  for(const line of wrap(title,Math.floor((width-2*margin)/21))){text(line,margin,y,{size:29,weight:700});y+=35;}
  for(const line of wrap(options.subtitle,Math.floor((width-2*margin)/10))){text(line,margin,y-2,{size:15,color:theme.muted});y+=21;}
  if(theme.focus){
   node('rect',{x:margin,y:y+2,width:38,height:3,fill:theme.accent});y+=9;
  }
  y+=4;
  const header=columns.map(([label,unit])=>wrap(label+(unit?' ('+unit+')':''),Math.floor((span-24)/10.5)));
  const headHeight=20+Math.max(...header.map(lines=>lines.length))*19;
  node('rect',{x:margin,y,width:width-2*margin,height:headHeight,fill:theme.head});
  if(theme.focusHead)node('rect',{x:margin+span,y,width:2*span,height:headHeight,fill:theme.focusHead});
  rule(y,theme.accent,2);
  header.forEach((lines,i)=>lines.forEach((line,j)=>text(line,margin+span*i+12,y+23+j*19,
   {size:15,color:theme.headText,weight:700,space:span-24})));
  y+=headHeight;rule(y,theme.accent);
  const rowHeight=theme.compact?23:31;
  function decimalText(value,x,y,space){
   const [whole,fraction='']=value.split(/(?=[,e])/u,2);
   text(whole,x,y,{align:'end',space,size:13});
   if(fraction)text(value.slice(whole.length),x,y,{space,size:13});
  }
  points.forEach((row,index)=>{
   const cells=tableCells(row,spec,options);
   if(theme.band&&index%2===0)node('rect',{x:margin,y,width:width-2*margin,height:rowHeight,fill:theme.band});
   if(theme.focus)node('rect',{x:margin+span,y,width:2*span,height:rowHeight,fill:theme.focus});
   const last=cells.length-1-(options.status?1:0)-(options.phase?4:0),marked=isMarked(row,options);
   if(marked)node('rect',{x:margin+last*span,y,width:span,height:rowHeight,fill:theme.attention,'data-table-scatter-flag':''});
   cells.forEach((value,i)=>{
    const column=margin+span*i;
    if(theme.compact&&i===1){
     const [measure,error]=value.split(' ± ');
     decimalText(measure,column+span*.23,y+16,span*.21);
     if(error!==undefined){
      text('±',column+span*.53,y+16,{align:'middle',size:13});
      decimalText(error,column+span*.74,y+16,span*.22);
     }
     return;
    }
    const focus=Boolean(theme.focus)&&(i===1||i===2),flag=marked&&i===last;
    text(value,column+span-13,y+(theme.compact?16:20),{align:'end',space:span-26,
     weight:focus||flag?700:400,color:flag?theme.attentionInk:focus?theme.focusInk:theme.text});
   });
   y+=rowHeight;
   if(options.style==='grid'||theme.focus||theme.compact&&index%5===4)rule(y,theme.rule,.6);
  });
  rule(y,theme.accent,2);
  if(options.style==='grid')for(let i=0;i<=columns.length;i++){
   const x=margin+i*span;
   node('path',{d:`M${x} ${y-points.length*rowHeight-headHeight}V${y}`,stroke:theme.rule,'stroke-width':.7});
  }
  y+=24;
  const thresholdLabel=thresholdNote(options);
  if(thresholdLabel){text(thresholdLabel,margin,y,{size:13,color:theme.attentionInk});y+=18;}
  if(options.note)for(const line of wrap(options.note,Math.floor((width-2*margin)/9))){
   text(line,margin,y,{size:13,color:theme.muted});y+=18;
  }
  text('Righe '+(offset+1)+'–'+(offset+points.length)+' di '+rows.length+' · Pagina '+page+' / '+total,margin,y,
   {size:12,color:theme.muted});
  y+=22;
  const height=theme.compact?Math.max(y,Math.round(width*Math.SQRT2)):y;
  const pageWidth=theme.compact?Math.round(height/Math.SQRT2):width,left=(width-pageWidth)/2;
  svg.prepend(node('rect',{x:left,width:pageWidth,height,fill:theme.background}));
  svg.setAttribute('viewBox',`${left} 0 ${pageWidth} ${height}`);svg.setAttribute('width',pageWidth);svg.setAttribute('height',height);
  return {svg,page,total};
 }
 function latex(spec,options){
  const columns=tableColumns(spec,options),theme=styles[options.style]||styles.academic;
  const special={'—':'---','−':'-','±':String.raw`\ensuremath{\pm}`,'σ':String.raw`\ensuremath{\sigma}`,'≥':String.raw`\ensuremath{\geq}`};
  const escape=value=>Array.from(String(value??'')).map(ch=>special[ch]||(/[àèéìòùÀÈÉÌÒÙ]/.test(ch)?ch:window.LatexExport.escape(ch))).join('');
  const define=(name,color)=>String.raw`\definecolor{${name}}{HTML}{${color.slice(1).length===3?Array.from(color.slice(1),v=>v+v).join(''):color.slice(1)}}`;
  const separator=String.raw` \\`;
  const head=String.raw`\rowcolor{Testata}`+columns.map(([label,unit],i)=>
   (theme.focusHead&&(i===1||i===2)?String.raw`\cellcolor{TestataValori}`:'')+
   String.raw`\textcolor{TestoTestata}{\textbf{${escape(label+(unit?' ('+unit+')':''))}}}`).join(' & ')+separator;
  const rows=spec.rows.map((row,i)=>{
   const tint=theme.band&&i%2===0?String.raw`\rowcolor{Riga}`:'';
   const cells=tableCells(row,spec,options).map((cell,j)=>{
    const paint=theme.focus&&(j===1||j===2)?String.raw`\cellcolor{Valori}\bfseries `:
     j===columns.length-1-(options.status?1:0)-(options.phase?4:0)&&isMarked(row,options)?String.raw`\cellcolor{Scarto}\bfseries `:'';
    return paint+escape(cell);
   });
   return tint+cells.join(' & ')+separator+(options.style==='grid'?String.raw` \hline`:'');
  });
  const colWidth=String.raw`\dimexpr\linewidth/${columns.length}-2\tabcolsep-1pt\relax`;
  const column=String.raw`>{\raggedleft\arraybackslash}p{${colWidth}}`;
  const format=options.style==='grid'?'|'+columns.map(()=>column).join('|')+'|':columns.map(()=>column).join('');
  const line=options.style==='grid'?String.raw`\hline`:String.raw`\toprule`;
  const bottom=options.style==='grid'?String.raw`\hline`:String.raw`\bottomrule`;
  const rules=[define('Testata',theme.head),define('TestoTestata',theme.headText),
   ...(theme.band?[define('Riga',theme.band)]:[]),...(theme.focus?[define('Valori',theme.focus),define('TestataValori',theme.focusHead)]:[]),
   ...(theme.attention?[define('Scarto',theme.attention)]:[])];
  return [
   '% Tabella completa. Modifica intestazioni, righe e colori; nessun file dati esterno.',
   String.raw`\documentclass[a4paper,${columns.length>4?'landscape':'portrait'},10pt]{article}`,
   String.raw`\usepackage[T1]{fontenc}`,String.raw`\usepackage[utf8]{inputenc}`,
   String.raw`\usepackage[margin=16mm]{geometry}`,String.raw`\usepackage[table]{xcolor}`,
   String.raw`\usepackage{longtable,array,booktabs}`,...rules,String.raw`\begin{document}`,
   String.raw`\section*{${escape(options.title||spec.title)}}`,
   ...(options.subtitle?[escape(options.subtitle)+String.raw`\par`]:[]),
   String.raw`\begin{longtable}{${format}}`,line,head,String.raw`\hline\endfirsthead`,line,head,
   String.raw`\hline\endhead`,bottom,String.raw`\endlastfoot`,...rows,String.raw`\end{longtable}`,
   ...(thresholdNote(options)?[escape(thresholdNote(options))+String.raw`\par`]:[]),
   ...(options.note?[escape(options.note)+String.raw`\par`]:[]),String.raw`\end{document}`,''
  ].join('\n');
 }
 function install(section,source){
  const fields=document.createElement('div');fields.className='comparison-fields table-fields';
  fields.innerHTML='<label>Stile tabella<select data-table-style>'+
   Object.entries(styles).map(([id,style])=>`<option value="${id}">${style.name}</option>`).join('')+'</select></label>'+
   '<label>Cifre significative di u<select data-table-digits><option>1</option><option selected>2</option><option>3</option></select></label>'+
   '<label>Titolo<input data-table-title maxlength="120" placeholder="Nome dei dati"></label>'+
   '<label>Sottotitolo<input data-table-subtitle maxlength="180"></label>'+
   '<label>Intestazione X<input data-table-x-label maxlength="52" placeholder="Ascissa"></label>'+
   '<label>Intestazione misura<input data-table-y-label maxlength="52" placeholder="Misura"></label>'+
   '<label>Intestazione incertezza<input data-table-u-label maxlength="52" placeholder="Incertezza standard"></label>'+
   '<label>Nota da stampare<input data-table-note maxlength="220"></label>'+
   '<label class="table-check"><input type="checkbox" data-table-fit checked> Colonna fit</label>'+
   '<label class="table-check"><input type="checkbox" data-table-model checked> Colonna modello</label>'+
   '<label class="table-check"><input type="checkbox" data-table-residual checked> Colonna scarto / u</label>'+
   '<label class="table-check" hidden><input type="checkbox" data-table-phase> Colonne fase</label>'+
   '<label class="table-check"><input type="checkbox" data-table-status checked> Colonna stato</label>'+
   '<label hidden>Soglia |scarto / u|<input type="number" min="0.1" max="99" step="0.1" value="2" data-table-threshold></label>';
  const footer=document.createElement('div');footer.className='table-image-actions';
  footer.innerHTML='<label>Righe per immagine <select data-table-per-page><option>10</option><option selected>20</option><option>40</option></select></label>'+
   '<div class="table-pages"><button type="button" aria-label="Pagina precedente" data-table-prev>←</button>'+
   '<span data-table-page role="status"></span><button type="button" aria-label="Pagina successiva" data-table-next>→</button></div>'+
   '<button type="button" data-table-png>Scarica PNG</button><button type="button" data-table-svg>Scarica SVG</button>'+
   '<button type="button" data-table-source>Codice tabella</button>';
  const files=window.StudentUI.actionDisclosure('Scarica','Scarica tabella',[
   ...footer.querySelectorAll('[data-table-png],[data-table-svg],[data-table-source]')
  ]);
  footer.append(files);
  const hint=document.createElement('p');hint.className='table-hint';
  hint.textContent='La misura viene arrotondata alla stessa posizione decimale di u. Il file mostra la pagina visibile.';
  const preview=document.createElement('div');preview.className='table-image-preview';preview.setAttribute('aria-label','Anteprima della tabella');
  section.append(fields,hint,footer,preview);
  const $=name=>section.querySelector('[data-table-'+name+']'),value=name=>$(name).value.trim();
  let page=1,frame=0,last=null;
  function refresh(){
   const spec=source(),ready=Boolean(spec?.rows.length);
   for(const name of ['png','svg','source','prev','next'])$(name).disabled=!ready;
   if(!ready){last=null;$('page').textContent='';preview.textContent='Salva le misure per vedere la tabella.';return;}
   $('fit').disabled=!spec.hasFit;$('model').disabled=!spec.hasModel;$('residual').disabled=!spec.hasResidual;$('status').disabled=!spec.hasStatus;$('phase').closest('label').hidden=!spec.hasPhase;
   const options={style:value('style'),digits:Number(value('digits')),title:value('title'),subtitle:value('subtitle'),
    xLabel:value('x-label'),yLabel:value('y-label'),uLabel:value('u-label'),note:value('note'),
    fit:!$('fit').disabled&&$('fit').checked,model:!$('model').disabled&&$('model').checked,residual:!$('residual').disabled&&$('residual').checked,
    status:!$('status').disabled&&$('status').checked,phase:spec.hasPhase&&$('phase').checked,page,perPage:Number(value('per-page')),threshold:Number(value('threshold'))};
   $('threshold').closest('label').hidden=options.style!=='checks'||!options.residual;
   last={...build(spec,options),spec,options};
   page=last.page;
   $('page').textContent='Pagina '+page+' / '+last.total;
   $('prev').disabled=page===1;$('next').disabled=page===last.total;
   preview.replaceChildren(last.svg);
  }
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(section.isConnected&&!section.hidden)refresh();});};
  fields.addEventListener('input',schedule);fields.addEventListener('change',schedule);
  $('per-page').addEventListener('change',()=>{page=1;refresh();});
  $('prev').addEventListener('click',()=>{page--;refresh();});$('next').addEventListener('click',()=>{page++;refresh();});
  async function save(format){
   refresh();if(!last)return;
   const name='tabella-confronto-'+last.page;
   try{
    if(format==='png')await window.PlotExport.savePNG(last.svg,name);
    else window.circuitEditor.download(new XMLSerializer().serializeToString(last.svg),'image/svg+xml',name+'.svg');
   }catch(error){preview.textContent=error.message;}
  }
  for(const format of ['png','svg'])$(format).addEventListener('click',()=>save(format));
  $('source').addEventListener('click',()=>{
   refresh();if(!last)return;
   const {spec,options,svg,page}=last;
   window.SourceDialog.open('Codice della tabella',[
    {label:'LaTeX · tutte le righe',extension:'.tex',mime:'application/x-tex;charset=utf-8',
     description:'Documento compilabile con intestazioni, arrotondamento, stile e tutte le righe della tabella.',
     source:()=>latex(spec,options)},
    {label:'SVG · pagina '+page,extension:'.svg',mime:'image/svg+xml;charset=utf-8',
     description:'Sorgente vettoriale della pagina mostrata nell’anteprima.',
     source:()=>new XMLSerializer().serializeToString(svg)}
   ],'tabella-confronto');
  });
  return {refresh:schedule, snapshot:()=>{refresh();return last?{spec:last.spec,options:last.options}:null;}};
 }
 function printTable(spec,options){
  const table=document.createElement('table'),columns=tableColumns(spec,options);
  const head=document.createElement('thead'),header=document.createElement('tr');head.append(header);table.append(head);
  for(const [label,unit] of columns){
   const th=document.createElement('th');th.scope='col';th.textContent=label+(unit?' ('+unit+')':'');header.append(th);
  }
  const body=document.createElement('tbody'),markedColumn=columns.length-1-(options.status?1:0)-(options.phase?4:0);
  table.append(body);
  for(const row of spec.rows){
   const tr=document.createElement('tr'),marked=isMarked(row,options);body.append(tr);
   tableCells(row,spec,options).forEach((value,i)=>{
    const cell=document.createElement('td');cell.textContent=value;if(marked&&i===markedColumn)cell.className='report-outlier';tr.append(cell);
   });
  }
  return table;
 }
 function captureCells(row,sigma){
  const cells=row.map(value=>typeof value==='number'?formatMeasurement(value,null,1).value:value??'');
  for(let i=0;i<(sigma?.length||0);i+=2){
   const [valueIndex,sigmaIndex]=sigma.slice(i,i+2);
   if(Number.isFinite(row[valueIndex])&&row[sigmaIndex]>0){
    const formatted=formatMeasurement(row[valueIndex],row[sigmaIndex],1);
    cells[valueIndex]=formatted.value;cells[sigmaIndex]=formatted.uncertainty;
   }
  }
  return cells;
 }
 function captureTable({title,head,rows,sigma,note}){
  const section=document.createElement('section'),table=document.createElement('table');
  const caption=document.createElement('caption');caption.textContent=title;
  const line=(tag,cells)=>{
   const tr=document.createElement('tr');
   for(const value of cells){
    const cell=document.createElement(tag);cell.textContent=value;
    if(tag==='th')cell.scope='col';
    tr.append(cell);
   }
   return tr;
  };
  const thead=document.createElement('thead'),body=document.createElement('tbody');
  thead.append(line('th',head));
  for(const row of rows)body.append(line('td',captureCells(row,sigma)));
  table.append(caption,thead,body);section.append(table);
  if(note){const text=document.createElement('p');text.textContent=note;section.append(text);}
  return section;
 }
 window.ComparisonTable={install,formatMeasurement,build,latex,printTable,thresholdNote,reportData,captureCells,captureTable};
})();
