/* Small OOXML writer for the browser. Data cells and chart ranges share the same source. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./lab-files.js'));
  else root.XlsxWorkbook=factory(root.LabFiles);
})(globalThis,function(F){
  'use strict';
  const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const drawing='http://schemas.openxmlformats.org/drawingml/2006';
  const types='application/vnd.openxmlformats-officedocument.';
  const xml=s=>'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+s;
  const finite=Number.isFinite;
  const clean=v=>String(v??'').replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,'�');
  const escape=v=>F.esc(clean(v));
  const cellText=v=>escape(clean(v).slice(0,32000).replace(/_x[\da-f]{4}_/gi,m=>'_x005F_'+m.slice(1)));
  function col(i){
    let label='';
    for(let n=i+1;n>0;n=Math.floor((n-1)/26))label=String.fromCharCode(65+(n-1)%26)+label;
    return label;
  }
  const styles=xml(`<styleSheet xmlns="${main}">
    <numFmts count="1"><numFmt numFmtId="164" formatCode="0.0000E+00"/></numFmts>
    <fonts count="3">
      <font><sz val="10"/><color rgb="FF24292F"/><name val="Calibri"/></font>
      <font><b/><sz val="16"/><color rgb="FF24292F"/><name val="Calibri"/></font>
      <font><b/><sz val="10"/><color rgb="FF24292F"/><name val="Calibri"/></font>
    </fonts>
    <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FFF0F1F2"/></patternFill></fill>
    </fills>
    <borders count="3"><border/><border><bottom style="thin"><color rgb="FFB6BCC4"/></bottom></border>
      <border><left style="thin"><color rgb="FFC7CFD7"/></left><right style="thin"><color rgb="FFC7CFD7"/></right><top style="thin"><color rgb="FFC7CFD7"/></top><bottom style="thin"><color rgb="FFC7CFD7"/></bottom></border>
    </borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="9">
      <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf>
      <xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
      <xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
      <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
      <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
      <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
      <xf numFmtId="0" fontId="0" fillId="0" borderId="2" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
      <xf numFmtId="164" fontId="0" fillId="0" borderId="2" xfId="0" applyBorder="1" applyNumberFormat="1"/>
      <xf numFmtId="0" fontId="2" fillId="2" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    </cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  </styleSheet>`);
  const relationships=entries=>xml('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
    entries.map(([type,target],i)=>`<Relationship Id="rId${i+1}" Type="${rel}/${type}" Target="${target}"/>`).join('')+'</Relationships>');
  function worksheet(sheet){
    const merges=[];
    const rows=sheet.rows.map(({cells,style=0,height,merges:iMerges},i)=>{
      const r=i+1;
      for(const [a,b] of iMerges||[])merges.push(`${col(a)}${r}:${col(b)}${r}`);
      const values=cells.map((value,j)=>{
        const id=col(j+1)+r;
        const base=Array.isArray(style)?style[j]:style;
        const scientific=finite(value)&&value!==0&&(Math.abs(value)<.001||Math.abs(value)>=1e7);
        const s=scientific&&base===6?7:base||(scientific?5:0);
        const formatting=s?` s="${s}"`:'';
        if(finite(value))return `<c r="${id}"${formatting}><v>${value}</v></c>`;
        if(typeof value==='string'&&value!=='')return `<c r="${id}"${formatting} t="inlineStr"><is><t xml:space="preserve">${cellText(value)}</t></is></c>`;
        return s?`<c r="${id}"${formatting}/>`:'';
      }).join('');
      return values?`<row r="${r}"${height?` ht="${height}" customHeight="1"`:''}>${values}</row>`:'';
    }).join('');
    const widths=[2,...sheet.widths];
    const pane=sheet.freeze?`<pane ySplit="${sheet.freeze}" topLeftCell="A${sheet.freeze+1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="B${sheet.freeze+1}" sqref="B${sheet.freeze+1}"/>`:'<selection activeCell="B2" sqref="B2"/>';
    return xml(`<worksheet xmlns="${main}" xmlns:r="${rel}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="1" zoomScale="90" workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="14"/><cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData>`+
      (sheet.filter?`<autoFilter ref="${sheet.filter}"/>`:'')+
      (merges.length?`<mergeCells count="${merges.length}">${merges.map(ref=>`<mergeCell ref="${ref}"/>`).join('')}</mergeCells>`:'')+
      '<printOptions horizontalCentered="1"/><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>'+
      `<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="${sheet.multiPage?0:1}"/>`+
      ((sheet.charts.length||images(sheet).length)?'<drawing r:id="rId1"/>':'')+'</worksheet>');
  }
  const palette=['315D83','565C63'];
  function chartFile(sheet,chart){
    const title=text=>`<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="it-IT"/><a:t>${escape(text)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`;
    const formula=(j,from,to)=>`'${sheet.name.replace(/'/g,"''")}'!$${col(j+1)}$${from}:$${col(j+1)}$${to}`;
    function ref(j,range=chart){
      const {from,to}=range,count=to-from+1;
      const points=sheet.rows.slice(from-1,to).map(({cells},i)=>finite(cells[j])?`<c:pt idx="${i}"><c:v>${cells[j]}</c:v></c:pt>`:'').join('');
      return `<c:numRef><c:f>${escape(formula(j,from,to))}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${count}"/>${points}</c:numCache></c:numRef>`;
    }
    const series=chart.series.map((s,i)=>{
      const color=palette[i%palette.length];
      const line=s.points?'<a:noFill/>':`<a:solidFill><a:srgbClr val="${color}"/></a:solidFill>`+(s.dashed?'<a:prstDash val="dash"/>':'');
      const marker=s.points?`<c:marker><c:symbol val="circle"/><c:size val="5"/><c:spPr><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr></c:marker>`:'<c:marker><c:symbol val="none"/></c:marker>';
      const error=s.error==null?'':`<c:errBars><c:errDir val="y"/><c:errBarType val="both"/><c:errValType val="cust"/><c:plus>${ref(s.error)}</c:plus><c:minus>${ref(s.error)}</c:minus></c:errBars>`;
      return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${escape(s.label)}</c:v></c:tx><c:spPr><a:ln w="25400">${line}</a:ln></c:spPr>${marker}${error}<c:xVal>${ref(s.xColumn??0,s.range)}</c:xVal><c:yVal>${ref(s.column,s.range)}</c:yVal><c:smooth val="0"/></c:ser>`;
    }).join('');
    const axis=(id,other,side,label,log)=>`<c:valAx><c:axId val="${id}"/><c:scaling>${log?'<c:logBase val="10"/>':''}<c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${side}"/>${side==='l'?'<c:majorGridlines/>':''}${title(label)}<c:numFmt formatCode="General" sourceLinked="0"/><c:tickLblPos val="low"/><c:crossAx val="${other}"/><c:crosses val="min"/><c:crossBetween val="midCat"/></c:valAx>`;
    return xml(`<c:chartSpace xmlns:c="${drawing}/chart" xmlns:a="${drawing}/main"><c:lang val="it-IT"/><c:chart>${title(chart.title)}<c:plotArea><c:layout/><c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>${series}<c:axId val="501"/><c:axId val="502"/></c:scatterChart>${axis(501,502,'b',chart.x,chart.logX)}${axis(502,501,'l',chart.y,chart.logY)}</c:plotArea>${chart.legend||chart.series.length>1?'<c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend>':''}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`);
  }
  const images=sheet=>[sheet.image,...(sheet.photos||[])].filter(Boolean);
  function drawingFile(sheet){
    const point=(tag,c,r)=>`<xdr:${tag}><xdr:col>${c}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:${tag}>`;
    const charts=sheet.charts.map((chart,i)=>{
      const {x,y,endX,endY}=chart.box,n=i+1;
      return `<xdr:twoCellAnchor editAs="oneCell">${point('from',x,y)}${point('to',endX,endY)}<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${n}" name="${escape(chart.title)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${drawing}/chart"><c:chart r:id="rId${n}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
    }).join('');
    const pictures=images(sheet).map((image,i)=>`<xdr:oneCellAnchor>${point('from',image.x??6,image.y??5)}<xdr:ext cx="${image.width*9525}" cy="${image.height*9525}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${sheet.charts.length+i+1}" name="${escape(image.name||'Schema elettrico')}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${sheet.charts.length+i+1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`).join('');
    return xml(`<xdr:wsDr xmlns:xdr="${drawing}/spreadsheetDrawing" xmlns:a="${drawing}/main" xmlns:c="${drawing}/chart" xmlns:r="${rel}">${charts}${pictures}</xdr:wsDr>`);
  }
  function build(sheets){
    const files={},overrides=[];
    function part(path,type,contents){
      files[path]=contents;
      overrides.push(`<Override PartName="/${path}" ContentType="${types}${type}+xml"/>`);
    }
    files['_rels/.rels']=relationships([['officeDocument','xl/workbook.xml']]);
    files['xl/_rels/workbook.xml.rels']=relationships([...sheets.map((_,i)=>['worksheet',`worksheets/sheet${i+1}.xml`]),['styles','styles.xml']]);
    part('xl/workbook.xml','spreadsheetml.sheet.main',xml(`<workbook xmlns="${main}" xmlns:r="${rel}"><bookViews><workbookView/></bookViews><sheets>${sheets.map((s,i)=>`<sheet name="${escape(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets><definedNames>${sheets.map((s,i)=>`<definedName name="_xlnm.Print_Area" localSheetId="${i}">${escape("'"+s.name.replace(/'/g,"''")+"'!$B$2:$L$"+s.printEnd)}</definedName>`).join('')}</definedNames><calcPr calcMode="auto" fullCalcOnLoad="1" iterate="0"/></workbook>`));
    part('xl/styles.xml','spreadsheetml.styles',styles);
    let nextChart=1;
    for(const [i,sheet] of sheets.entries()){
      const n=i+1;
      part(`xl/worksheets/sheet${n}.xml`,'spreadsheetml.worksheet',worksheet(sheet));
      if(!sheet.charts.length&&!images(sheet).length)continue;
      files[`xl/worksheets/_rels/sheet${n}.xml.rels`]=relationships([['drawing',`../drawings/drawing${n}.xml`]]);
      part(`xl/drawings/drawing${n}.xml`,'drawing',drawingFile(sheet));
      const chartLinks=sheet.charts.map(chart=>{
        const file=`chart${nextChart++}.xml`;
        part('xl/charts/'+file,'drawingml.chart',chartFile(sheet,chart));
        return ['chart','../charts/'+file];
      });
      for(const [index,image] of images(sheet).entries()){
        const imageFile=image.extension?`foto${n}-${index}.${image.extension}`:`schema${n}.png`;
        files['xl/media/'+imageFile]=image.bytes;
        chartLinks.push(['image','../media/'+imageFile]);
      }
      files[`xl/drawings/_rels/drawing${n}.xml.rels`]=relationships(chartLinks);
    }
    files['[Content_Types].xml']=xml('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/>'+overrides.join('')+'</Types>');
    return F.zipWorkbook(files);
  }
  return {build,col};
});
