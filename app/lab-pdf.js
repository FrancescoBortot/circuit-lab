/* A4 source for the linear lab report. All user strings are plain LaTeX text. */
(() => {
 'use strict';
 const tex=String.raw;
 const italian=new Intl.NumberFormat('it-IT',{maximumSignificantDigits:6,useGrouping:false});
 const scientific=new Intl.NumberFormat('it-IT',{maximumSignificantDigits:6,notation:'scientific',useGrouping:false});
 const dateFormat=new Intl.DateTimeFormat('it-IT',{dateStyle:'long',timeZone:'UTC'});
 const glyphs={'’':"'",'‘':"'",'“':'«','”':'»','·':tex`\textperiodcentered{}`,'–':'--','—':'---',
  '±':tex`\ensuremath{\pm}`,'σ':tex`\ensuremath{\sigma}`,'χ':tex`\ensuremath{\chi}`,
  '²':tex`\textsuperscript{2}`,'⁻':tex`\textsuperscript{-}`,'ᴮ':tex`\textsuperscript{B}`,
  'ᴬ':tex`\textsuperscript{A}`,'ₒ':tex`\ensuremath{_{\mathrm{o}}}`,'′':tex`\ensuremath{\prime}`,
  '₀':tex`\ensuremath{_0}`,'₁':tex`\ensuremath{_1}`,'₂':tex`\ensuremath{_2}`,
  'ₛ':tex`\ensuremath{_{\mathrm{s}}}`,'ᴅ':tex`\ensuremath{_{\mathrm{D}}}`,
  'ɢ':tex`\ensuremath{_{\mathrm{G}}}`,'꜀':tex`\ensuremath{_{\mathrm{C}}}`};
 const clean=value=>String(value??'').normalize('NFC').replace(/\s+/gu,' ').trim();
 const glyph=ch=>glyphs[ch]||(/^[\u00c0-\u00ff«»]$/u.test(ch)&&!['µ','×'].includes(ch)?ch:window.LatexExport.escape(ch));
 const escape=value=>Array.from(clean(value),glyph).join('');
 function flowingText(value){
  return clean(value).split(' ').map(word=>{
   const characters=Array.from(word,glyph);
   return characters.join(characters.length>16?tex`\allowbreak{}`:'');
  }).join(' ');
 }
 const number=value=>Number.isFinite(value)?(value!==0&&(Math.abs(value)<1e-3||Math.abs(value)>=1e6)?scientific:italian).format(value):'';
 const quantity=(value,unit)=>[typeof value==='number'?number(value):value,unit].filter(v=>v!==null&&v!==undefined&&v!=='').join(' ');
 const row=parts=>parts.map(escape).join(' & ')+tex` \\`;
 const image=(name,width,height)=>tex`\figura{${width}}{${height}mm}{${name}}`;
 const fileName=(choice,date)=>'Circuit-Lab-'+(choice.day?'giornata-'+choice.day:choice.experiment)+'-'+date+'.pdf';
 const preamble=tex`\documentclass[10pt,a4paper]{article}
\usepackage[top=9.5mm,bottom=12mm,left=12mm,right=12mm,footskip=8mm]{geometry}
\usepackage[T1]{fontenc}
\usepackage{lmodern}
\usepackage{graphicx}
\usepackage{array}
\usepackage{color}
\usepackage{colortbl}
\usepackage{longtable}
\renewcommand{\familydefault}{\sfdefault}
\definecolor{ink}{rgb}{.13,.19,.28}
\definecolor{muted}{rgb}{.30,.35,.42}
\definecolor{rulegray}{rgb}{.72,.77,.82}
\definecolor{intestazione}{rgb}{.89,.92,.95}
\definecolor{alternata}{rgb}{.961,.968,.977}
\parindent=0pt
\setlength{\LTpre}{1mm}
\setlength{\LTpost}{2mm}
\setlength{\emergencystretch}{2em}
\setlength{\tabcolsep}{3pt}
\renewcommand{\arraystretch}{1.025}
\raggedbottom
\makeatletter
\def\ps@circuitlab{\let\@oddhead\@empty\def\@oddfoot{\vbox{\color{muted}\hrule height .35pt\vskip 3pt
 \hbox to \textwidth{\footnotesize Circuit Lab\hfil\thepage}}}\let\@evenfoot\@oddfoot\let\@evenhead\@oddhead}
\makeatother
\pagestyle{circuitlab}
\newcommand{\regola}{\par\vspace{1.3mm}{\color{rulegray}\hrule height .5pt}\vspace{1.7mm}}
\newcommand{\etichetta}[1]{{\color{ink}\bfseries #1}\par\vspace{.9mm}}
\newcommand{\figura}[3]{\noindent\makebox[\linewidth][c]{\includegraphics[width=#1,height=#2,keepaspectratio]{#3}}\par}
\newsavebox{\esperienzabox}
\newcommand{\esperienza}[2]{%
 \sbox{\esperienzabox}{\begin{minipage}{\linewidth}#1#2\end{minipage}}%
 \ifdim\dimexpr\ht\esperienzabox+\dp\esperienzabox\relax>\textheight
  #1#2%
 \else
  \noindent\usebox{\esperienzabox}\par
 \fi}
\begin{document}
`;
 function mini(width,body){
  return tex`\begin{minipage}[t]{${width}\linewidth}\vspace{0pt}
${body}
\end{minipage}`;
 }
 function block(body){
  return tex`\noindent${mini(1,body)}\par\vspace{1.4mm}`;
 }
 function table(head,rows,{numeric=false,widths,spanning=false}={}){
  if(!rows.length)return '';
  const shares=widths||head.map(()=>1/head.length);
  const columns=shares.map((share,i)=>{
   const alignment=i===0&&!numeric?tex`\raggedright`:tex`\raggedleft`;
   return tex`>{${alignment}\arraybackslash}p{\dimexpr ${share.toFixed(5)}\linewidth-2\tabcolsep-.02pt\relax}`;
  }).join('');
  const header=tex`\rowcolor{intestazione}`+head.map(label=>{
   const [,name,unit]=label.match(/^(.+) \(([^()]*)\)$/)||[null,label,''];
   return tex`\textbf{${flowingText(name)}}`+(unit?tex`\par{\scriptsize ${escape(unit)}}`:'');
  }).join(' & ')+tex`\\[-.2ex]`;
  const striped=rows.map((parts,i)=>{
   const cells=numeric?row(parts):[flowingText(parts[0]),...parts.slice(1).map(escape)].join(' & ')+tex` \\`;
   return (i%2===0?tex`\rowcolor{alternata}`:'')+cells;
  });
  const font=tex`{\fontsize{9.5}{11}\selectfont`;
  if(spanning)return [font+tex`\begin{longtable}{${columns}}`,header,tex`\endfirsthead`,header,
   tex`\endhead`,...striped,tex`\end{longtable}}`].join('\n');
  return [font+tex`\noindent\begin{tabular}{${columns}}`,header,...striped,tex`\end{tabular}\par}`].join('\n');
 }
 function benchTable(bench,spanning=false){
  const scale=bench.some(row=>row[3]);
  const rows=bench.map(([label,value,unit,range,sigma])=>{
   const reading=sigma>0?window.ComparisonTable.formatMeasurement(value,sigma,1):null;
   return [label,quantity(reading?reading.value+' ± '+reading.uncertainty:value,unit),...(scale?[range||'']:[])];
  });
  return table(['Misure al banco','Valore',...(scale?['Scala']:[])],rows,
   {widths:scale?[.50,.25,.25]:[.70,.30],spanning});
 }
 const benchFits=bench=>bench.length<=8;
 function setup({schema,components,bench}){
  const parts=components.map(([name,value,unit])=>[name.split(' · ')[0],quantity(value,unit)]);
  const mid=Math.ceil(parts.length/2);
  const pairs=parts.slice(0,mid).map((part,i)=>[...part,...(parts[i+mid]||['',''])]);
  const tables=[table(['ID','Valore','ID','Valore'],pairs,{numeric:true,widths:[.14,.36,.14,.36]})];
  if(bench.length&&benchFits(bench))tables.push(tex`\vspace{2mm}`,benchTable(bench));
  return [
   mini(.565,tex`\etichetta{Schema elettrico}`+'\n'+image(schema,tex`\linewidth`,48)),
   tex`\hfill`,mini(.405,tables.join('\n')),tex`\par\vspace{1.5mm}`
  ].join('\n');
 }
 const beside=({image,table})=>Boolean(image&&table.rows.length<=14&&table.head.length<=5);
 function analysis(item){
  const condition=item.conditions?tex`\quad{\small\color{muted} ${flowingText(item.conditions)}}`:'';
  const heading=tex`{\color{ink}\bfseries ${flowingText(item.title)}}${condition}\par\vspace{.8mm}`;
  const {head,rows}=item.table;
  const estimates=item.estimates.map(([label,value])=>flowingText(label)+' '+escape(value)).join(tex` \textperiodcentered{} `);
  const details=[estimates,item.note&&flowingText(item.note)].filter(Boolean).map(line=>
   tex`\vspace{1mm}{\small\color{muted} ${line}\par}`).join('\n');
  if(beside(item))return block([heading,mini(.56,image(item.image,tex`\linewidth`,55)),
   tex`\hfill`,mini(.415,table(head,rows,{numeric:true})+'\n'+details)].join('\n'));
  const picture=item.image?image(item.image,tex`.78\linewidth`,82):'';
  return block([heading,picture,details].join('\n'))+
   '\n'+table(head,rows,{numeric:true,spanning:true});
 }
 function compose({title,date,day,experiences}){
  const [year,month,dayOfMonth]=date.split('-').map(Number);
  const reportDate=new Date(0);
  reportDate.setUTCFullYear(year,month-1,dayOfMonth);
  const dateLabel=dateFormat.format(reportDate);
  const header=tex`\noindent\parbox[t]{.74\linewidth}{\raggedright\color{ink}\Large\bfseries ${flowingText(title)}\par}\hfill
\parbox[t]{.24\linewidth}{\raggedleft\small\color{muted} ${escape(dateLabel)}}\regola`;
  const sections=[preamble];
  for(const [index,unit] of experiences.entries()){
   const {entry,bench,analyses,summaries=[],overlays=[],readings=[],photos=[]}=unit;
   const lead=[];
   if(index===0)lead.push(header);
   else lead.push(tex`\regola`);
   if(day||entry.name!==title)lead.push(tex`{\color{ink}\large\bfseries ${flowingText(entry.name)}\par}\vspace{1.4mm}`);
   lead.push(setup(unit));
   const compact=benchFits(bench)&&analyses.every(beside)&&!summaries.length&&!overlays.length;
   const blocks=analyses.map(analysis);
   if(compact){
    sections.push(tex`\esperienza{${block(lead.join('\n'))}}{${blocks.join('\n')}}`);
   }else{
    if(benchFits(bench)&&!summaries.length&&!overlays.length&&analyses.length&&beside(analyses[0]))lead.push(blocks.shift());
    sections.push(block(lead.join('\n')));
    if(!benchFits(bench))sections.push(benchTable(bench,true));
    for(const summary of summaries){
     const body=table(summary.head,summary.rows.map(row=>window.ComparisonTable.captureCells(row,summary.sigma)),
      {spanning:summary.rows.length>12});
     const heading=tex`\etichetta{${flowingText(summary.title)}}`;
     const note=summary.note?tex`{\small\color{muted} ${flowingText(summary.note)}\par}`:'';
     if(summary.rows.length>12)sections.push(heading,body,note);else sections.push(block([heading,body,note].join('\n')));
    }
    for(const overlay of overlays)
     sections.push(block(tex`\etichetta{${flowingText(overlay.title)}}`+'\n'+image(overlay.file,tex`.82\linewidth`,64)));
    sections.push(...blocks);
   }
   for(const reading of readings){
    sections.push(tex`\etichetta{${flowingText(reading.title)}}`);
    sections.push(table(reading.head,reading.rows.map(cells=>cells.map(value=>
     typeof value==='number'?quantity(value):String(value??''))),{spanning:true}));
   }
   for(const [index,photo] of photos.entries()){
    const heading=index===0?tex`\etichetta{Foto e schermate}`+'\n':'';
    sections.push(block(heading+image(photo.file,tex`\linewidth`,80)+'\n'+
     tex`\centering\small\color{muted} ${flowingText(photo.title)}\par`));
   }
  }
  sections.push(tex`\end{document}`);
  return sections.join('\n');
 }
 window.LabPdf={compose,fileName,quantity};
})();
