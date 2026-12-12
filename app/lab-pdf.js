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
  'ₛ':tex`\ensuremath{_{\mathrm{s}}}`};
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
 const section=label=>tex`\sezione{${flowingText(label)}}`;
 const image=(name,width,height)=>tex`\figura{${width}}{${height}mm}{${name}}`;
 const fileName=(choice,date)=>'Circuit-Lab-'+(choice.day?'giornata-'+choice.day:choice.experiment)+'-'+date+'.pdf';
 const preamble=tex`\documentclass[10pt,a4paper]{article}
\usepackage[top=14mm,bottom=18mm,left=17mm,right=17mm,footskip=11mm]{geometry}
\usepackage[T1]{fontenc}
\usepackage{lmodern}
\usepackage{graphicx}
\usepackage{color}
\usepackage{array}
\usepackage{longtable}
\renewcommand{\familydefault}{\sfdefault}
\definecolor{ink}{rgb}{.13,.19,.28}
\definecolor{muted}{rgb}{.29,.36,.44}
\definecolor{rulegray}{rgb}{.78,.82,.85}
\setlength{\parindent}{0pt}
\setlength{\LTpre}{2pt}
\setlength{\LTpost}{5pt}
\setlength{\emergencystretch}{2em}
\setlength{\tabcolsep}{4pt}
\renewcommand{\arraystretch}{1.13}
\raggedbottom
\makeatletter
\def\ps@circuitlab{\let\@oddhead\@empty\def\@oddfoot{\vbox{\color{muted}\hrule height .35pt\vskip 4pt
 \hbox to \textwidth{\footnotesize Circuit Lab\hfil\thepage}}}\let\@evenfoot\@oddfoot\let\@evenhead\@oddhead}
\makeatother
\pagestyle{circuitlab}
\newcommand{\divider}{\par\vspace{2mm}{\color{rulegray}\hrule height .55pt}\vspace{4mm}}
\newcommand{\sezione}[1]{\par{\color{ink}\normalsize\bfseries #1}\par\nobreak\vspace{2mm}}
\newcommand{\figura}[3]{\noindent\makebox[\linewidth][c]{\includegraphics[width=#1,height=#2,keepaspectratio]{#3}}\par}
\newsavebox{\misurebox}
\newlength{\altezzagrafico}
\newcommand{\graficoetabella}[3]{%
 \sbox{\misurebox}{\begin{minipage}{\linewidth}\sezione{Misure}#3\end{minipage}}%
 \setlength{\altezzagrafico}{\dimexpr\pagegoal-\pagetotal-\ht\misurebox-\dp\misurebox-6mm\relax}%
 \ifdim\altezzagrafico>#2\setlength{\altezzagrafico}{#2}\fi
 \ifdim\altezzagrafico<63mm\setlength{\altezzagrafico}{#2}\fi
 \noindent\begin{minipage}{\linewidth}
 \figura{\linewidth}{\altezzagrafico}{#1}\vspace{3mm}\usebox{\misurebox}
 \end{minipage}\par}
\begin{document}
`;
 function table(head,rows,{numeric=false,compact=false}={}){
  if(!rows.length)return '';
  const column=tex`>{\raggedleft\arraybackslash}p{\dimexpr\linewidth/${head.length}-2\tabcolsep-1pt\relax}`;
  const columns=numeric?column.repeat(head.length):tex`p{.59\linewidth}>{\raggedleft\arraybackslash}p{.32\linewidth}`;
  const header=head.map(item=>tex`\textbf{${escape(item)}}`).join(' & ')+tex` \\ \hline`;
  if(compact)return [tex`{\small\noindent\begin{tabular}{${columns}}\hline`,
   header,...rows.map(row),tex`\hline\end{tabular}\par}`].join('\n');
  return [tex`{\small\begin{longtable}{${columns}}`,tex`\hline`,header,tex`\endfirsthead\hline`,header,
   tex`\endhead\hline\endfoot`,...rows.map(row),tex`\end{longtable}}`].join('\n');
 }
 function parts(components){
  return [tex`{\small\begin{tabular*}{\linewidth}{@{\extracolsep{\fill}}l r@{}}\hline`,
   ...components.map(([label,value,unit])=>row([label,quantity(value,unit)])),
   tex`\hline\end{tabular*}}\par`].join('\n');
 }
 function shortParts(components){
  return components.length<=11&&components.every(([label,value,unit])=>
   label.length<28&&quantity(value,unit).length<20);
 }
 function compose({title,date,day,experiences}){
  const sections=[preamble];
  const [year,month,dayOfMonth]=date.split('-').map(Number);
  const reportDate=new Date(0);
  reportDate.setUTCFullYear(year,month-1,dayOfMonth);
  const dateLabel=dateFormat.format(reportDate);
  const dayLabel=day?'Giornata '+day:'';
  const line=(left,right)=>tex`{\small\color{muted}\parbox[t]{.74\linewidth}{\raggedright ${flowingText(left)}}\hfill
   \parbox[t]{.24\linewidth}{\raggedleft ${escape(right)}}}\par`;
  experiences.forEach(({entry,schema,components,bench,analyses},i)=>{
   if(i)sections.push(tex`\clearpage`);
   const isSingle=experiences.length===1;
   const displayedTitle=isSingle?title:entry.name;
   const context=isSingle?(title===entry.name?(entry.group?'Attività integrative':'Giornata '+entry.day):entry.name):
    [title===dayLabel?dayLabel:title,'Esperienza '+entry.step].filter(Boolean).join(' · ');
   sections.push(line(context,dateLabel),
    tex`\vspace{2.4mm}{\raggedright\color{ink}\fontsize{25}{29}\selectfont\bfseries ${flowingText(displayedTitle)}\par}\divider`);
   const scheme=section('Schema elettrico')+'\n'+image(schema,tex`\linewidth`,components.length>11?61:42);
   if(shortParts(components)){
    sections.push(tex`\begin{minipage}[t]{.56\linewidth}\vspace{0pt}`,scheme,
     tex`\end{minipage}\hfill\begin{minipage}[t]{.40\linewidth}\vspace{0pt}`,
     section('Componenti e sorgenti'),parts(components),tex`\end{minipage}\par\vspace{4mm}`);
   }else{
    sections.push(scheme,tex`\vspace{4mm}`,section('Componenti e sorgenti'),
     table(['Componente','Valore'],components.map(([label,value,unit])=>[label,quantity(value,unit)])));
   }
   if(bench.length)sections.push(section('Misure al banco'),
    table(['Grandezza','Valore'],bench.map(([label,value,unit])=>[label,quantity(value,unit)])));
   analyses.forEach((analysis,index)=>{
    const continuation=index>0||components.length>11||bench.length>7;
    if(continuation)sections.push(tex`\clearpage`,line(displayedTitle,dateLabel),tex`\divider`);
    sections.push(section(analysis.title));
    if(analysis.conditions)sections.push(tex`{\small\color{muted}${flowingText(analysis.conditions)}\par}\vspace{2mm}`);
    if(analysis.estimates.length)sections.push(table(['Stima','Valore'],analysis.estimates));
    if(analysis.note)sections.push(tex`{\small\color{muted}${flowingText(analysis.note)}\par}\vspace{2mm}`);
    const height=continuation?144:108;
    const {head,rows}=analysis.table;
    if(analysis.image&&rows.length<=14){
     sections.push(tex`\graficoetabella{${analysis.image}}{${height}mm}{${table(head,rows,{numeric:true,compact:true})}}`);
    }else{
     if(analysis.image)sections.push(image(analysis.image,tex`\linewidth`,height),tex`\vspace{3mm}`);
     sections.push(section('Misure'),table(head,rows,{numeric:true}));
    }
   });
  });
  sections.push(tex`\end{document}`);
  return sections.join('\n');
 }
 window.LabPdf={compose,fileName,quantity};
})();
