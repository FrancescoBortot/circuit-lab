(() => {
  'use strict';
  const M=window.LabModel,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const timeDivisions=10,verticalDivisions=8;
  const channels={A:'CH1',B:'CH2'};
  const prefixes=[[1,''],[1e-3,'m'],[1e-6,'µ'],[1e-9,'n'],[1e-12,'p'],[1e-15,'f'],[1e3,'k'],[1e6,'M'],[1e9,'G'],[1e12,'T']];
  const divisionNumber=value=>String(Number(value.toPrecision(10))).replace('.',',');
  function verticalRange(min,max,manual){
    const span=max-min,center=min+span/2,ideal=(span||(center===0?1:Math.abs(center)*.2))/6.8;
    const decade=10**Math.floor(Math.log10(ideal));
    const step=manual??(([1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*decade>=ideal)??10)*decade);
    const origin=Math.round(center/step)*step;
    return {origin,step};
  }
  const ticks=(min,max,n=5)=>{const raw=(max-min)/n,p=10**Math.floor(Math.log10(raw)),f=raw/p,step=(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p,out=[];for(let i=Math.ceil(min/step);i*step<=max+step*1e-8&&out.length<30;i++)out.push(Math.abs(i*step)<step*1e-8?0:i*step);return out;};
  const escapePlot=value=>String(value??'').replace(/[<>&]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;'})[c]);
  // Keep the original stroke on the trace. Labels need a darker shade on white.
  const scaleInk=color=>({'#16804d':'#12643e','#e36c16':'#a3460b','#4264ef':'#2849b8'}[color]||
    (/^#[0-9a-f]{6}$/i.test(color)?'#'+color.slice(1).replace(/../g,pair=>Math.round(parseInt(pair,16)*.62).toString(16).padStart(2,'0')):'#344c68'));
  const scaleNumber=new Intl.NumberFormat('it-IT',{maximumSignificantDigits:4});
  function readingNumber(v){
    const text=scaleNumber.format(v===0?0:v);
    return text.length<=7?text:v.toExponential(2).replace('.',',').replace('e+','e');
  }
  const readableLength=(value,space,size)=>String(value??'').length*size*.66>space?
    ` textLength="${Math.max(1,space)}" lengthAdjust="spacingAndGlyphs"`:'';
  function samplePreview(rows,key,budget){
    if(rows.length<=budget)return rows;
    const stride=Math.ceil(rows.length/Math.max(1,Math.floor(budget/4))),chosen=[];
    for(let start=0;start<rows.length;start+=stride){
      const end=Math.min(start+stride,rows.length);
      let low=-1,high=-1,gap=-1;
      for(let i=start;i<end;i++){
        const value=rows[i][key];
        if(!Number.isFinite(value)){if(gap<0)gap=i;continue;}
        if(low<0||value<rows[low][key])low=i;
        if(high<0||value>rows[high][key])high=i;
      }
      const indices=new Set([start,end-1,low,high,gap]);
      for(const index of [...indices].sort((a,b)=>a-b))if(index>=0)chosen.push(rows[index]);
    }
    return chosen;
  }
  // Reserve a strip above the traces. Even at a phone's width, close markers
  // must not obscure one another, the channel units, or a peak on the curve.
  function labelPositions(points,x,left,right,inset=0,offset=0){
    const labels=new Map(),rows=[];
    for(const mark of points.filter(m=>m.detail&&x(m.x)>=left&&x(m.x)<=right).sort((a,b)=>a.x-b.x)){
      const width=Math.min(right-left-2*inset,12+mark.detail.length*6.8);
      let row=rows.at(-1);
      if(!row||row.used+width>right-left-2*inset){row={used:0,items:[]};rows.push(row);}
      const slot={width,y:1+offset+(rows.length-1)*21,start:Math.max(left+inset+row.used,x(mark.x)-width/2)};
      row.items.push(slot);row.used+=width+5;
      labels.set(mark,slot);
    }
    for(const row of rows){
      let edge=right-inset;
      for(const slot of row.items.reverse()){
        slot.start=Math.min(slot.start,edge-slot.width);
        edge=slot.start-5;
      }
    }
    return labels;
  }
  class LabPlot{
    constructor(svg,onCursor,onStateChange){this.svg=svg;this.onCursor=onCursor;this.onStateChange=onStateChange;this.series=[];this.data=[];this.pointers=new Map();this.dual=false;this.activeCursor='a';
      this.splitY=true;this.traceAxes=new Map();this.verticalSteps={};this.referenceTrace=null;
      this.controls=document.createElement('div');this.controls.className='cursor-toolbar';this.controls.setAttribute('role','group');this.controls.setAttribute('aria-label','Cursori del grafico');
      this.controls.innerHTML='<button data-cursor="toggle" aria-pressed="false">Due cursori</button><button data-cursor="a" aria-pressed="true" hidden>A</button><button data-cursor="b" aria-pressed="false" hidden>B</button><button type="button" data-ref-trace disabled aria-pressed="false" title="Congela la traccia attuale sullo sfondo per confrontare in tempo reale le modifiche">Fissa REF</button>';
      svg.parentElement.before(this.controls);
      this.interactionActive=false;svg.setAttribute('tabindex','0');
      this.activationHint=document.createElement('span');this.activationHint.className='plot-activation-hint';this.controls.append(this.activationHint);this.activationHint.id=svg.id+'InteractionHint';svg.setAttribute('aria-describedby',this.activationHint.id);
      this.scopeControls=document.createElement('div');this.scopeControls.className='plot-scope-controls';this.scopeControls.hidden=true;
      this.scopeControls.innerHTML=`
        <div class="plot-division-controls" role="group" aria-label="Scale per divisione">
          <div data-division-fields></div>
          <button type="button" data-scale-auto aria-label="Ripristina le scale automatiche">Auto</button>
          <details class="plot-trace-settings"><summary>Assi delle tracce</summary>
            <button type="button" data-split-y aria-pressed="true">Scale Y separate</button>
            <div data-trace-axes role="group" aria-label="Assi verticali delle tracce" hidden></div>
          </details>
        </div>
        <span data-scale-error role="status" hidden></span>
        <div class="plot-time-controls" role="group" aria-label="Finestra temporale">
          <label>Scorri nel tempo
            <input type="range" min="0" max="1000" value="500"
              title="Dalla vista completa, il primo spostamento mostra metà dell’intervallo">
          </label>
          <button type="button" data-time-zoom="out" aria-label="Allarga finestra temporale">−</button>
          <button type="button" data-time-zoom="in" aria-label="Restringi finestra temporale">+</button>
          <button type="button" data-time-zoom="fit">Tutto</button>
        </div>`;
      svg.parentElement.before(this.scopeControls);
      this.splitButton=this.scopeControls.querySelector('[data-split-y]');
      this.axisControls=this.scopeControls.querySelector('[data-trace-axes]');
      this.timePan=this.scopeControls.querySelector('input[type="range"]');
      this.divisionFields=this.scopeControls.querySelector('[data-division-fields]');
      this.scaleError=this.scopeControls.querySelector('[data-scale-error]');
      for(const [axis,label] of [['time','Tempo'],...Object.entries(channels)]){
        const field=document.createElement('div');
        field.className='plot-division';field.dataset.division=axis;
        field.innerHTML=`<span>${label}</span><input type="text" inputmode="decimal" aria-label="${label} per divisione"><select aria-label="Unità ${label} per divisione"></select>`;
        const input=field.querySelector('input'),unit=field.querySelector('select');
        input.addEventListener('input',()=>{input.dataset.draft='true';this.showScaleError(input,'');if(this.liveDivisions)this.applyDivision(axis,true);});
        input.addEventListener('change',()=>this.applyDivision(axis));
        input.addEventListener('keydown',event=>{
          if(event.key==='Enter'){event.preventDefault();this.applyDivision(axis);}
          if(event.key==='Escape'){event.preventDefault();delete input.dataset.draft;this.showScaleError(input,'');this.syncDivisions();}
        });
        unit.addEventListener('change',()=>{field.dataset.unitSelected=unit.value;this.syncDivisions();});
        this.divisionFields.append(field);
      }
      this.scopeControls.querySelector('[data-scale-auto]').addEventListener('click',()=>{
        this.splitY=this.config.defaultSplitY!==false;this.traceAxes.clear();this.verticalSteps={};
        this.resetDivisionInputs();this.syncScope();this.fit();
      });
      this.splitButton.addEventListener('click',()=>{this.splitY=!this.splitY;this.resetDivisionInputs();this.syncScope();this.draw();this.onStateChange?.();});
      this.axisControls.addEventListener('change',event=>{
        const select=event.target.closest('select');
        if(!select)return;
        this.traceAxes.set(this.config.yUnit+':'+select.dataset.traceKey,select.value);this.syncLegend();this.draw();this.onStateChange?.();
      });
      this.landmarkButton=document.createElement('button');this.landmarkButton.type='button';
      this.landmarkButton.textContent='Punti notevoli';
      this.showLandmarks=true;
      this.landmarkButton.hidden=true;this.landmarkButton.setAttribute('aria-pressed','true');
      this.landmarkButton.setAttribute('aria-controls',svg.id);
      this.landmarkButton.title='Mostra o nascondi i valori dei punti notevoli sul grafico';
      this.controls.append(this.landmarkButton);
      this.landmarkButton.addEventListener('click',()=>{
        this.showLandmarks=!this.showLandmarks;
        this.landmarkButton.setAttribute('aria-pressed',String(this.showLandmarks));this.draw();
      });
      const chooseLandmark=event=>{
        const el=event.target.closest('[data-plot-landmark]');
        if(!el)return;
        if(event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
        event.preventDefault();
        const key=Number(el.dataset.plotLandmark),mark=this.config.landmarks[key];
        if(this.pinnedLandmark===key)this.pinnedLandmark=null;
        else this.pinnedLandmark=key;
        this.activateInteraction(true);
        this.inspectDomain(this.toDomain(mark.x),true);
        this.draw();
        this.svg.querySelector('[data-plot-landmark="'+key+'"]')?.focus({preventScroll:true});
      };
      this.svg.addEventListener('click',chooseLandmark);
      this.svg.addEventListener('keydown',chooseLandmark);
      this.scopeControls.querySelector('.plot-time-controls').addEventListener('click',event=>{
        const action=event.target.closest('[data-time-zoom]')?.dataset.timeZoom;
        if(!action||!this.data.length)return;
        if(action==='fit')this.fit();else this.zoom(action==='in'?1.6:1/1.6);
      });
      this.timePan.addEventListener('input',()=>{
        if(!this.data.length)return;
        const total=this.domain[1]-this.domain[0],span=this.view[1]-this.view[0];
        const width=span>=total*(1-1e-9)?total/2:span;
        this.panTo(this.domain[0]+Number(this.timePan.value)/1000*(total-width),width);
      });
      const activate=value=>{
        const changed=this.interactionActive!==value;
        this.interactionActive=value;svg.classList.toggle('canvas-interaction-active',value);
        svg.style.touchAction=value?'none':'pan-y';this.updateActivationHint();
        if(changed)this.drawScaleReadings();
        if(!value){
          const ids=[...this.pointers.keys()];this.pointers.clear();this.drag=null;this.pinch=null;
          for(const id of ids)if(svg.hasPointerCapture?.(id))svg.releasePointerCapture(id);
        }
      };
      this.activateInteraction=activate;activate(false);
      let firstTap=null;
      this.activationPointer=e=>{
        firstTap=null;
        if(!svg.contains(e.target)){activate(false);return;}
        if(e.button!==0||e.ctrlKey||e.metaKey||e.altKey||this.interactionActive)return;
        activate(true);
        if(e.target.closest('[data-plot-landmark]'))return;
        if(this.legend&&this.point(e).inside)firstTap={id:e.pointerId,x:e.clientX,y:e.clientY};
        svg.focus({preventScroll:true});e.preventDefault();e.stopImmediatePropagation();
      };
      // Touch WebKit may omit click after activation. Ignore swipes and cancelled taps.
      svg.addEventListener('pointercancel',()=>{firstTap=null;});
      svg.addEventListener('pointerup',e=>{
        const start=firstTap;
        firstTap=null;
        if(!start||start.id!==e.pointerId||!this.interactionActive||Math.hypot(e.clientX-start.x,e.clientY-start.y)>8)return;
        const point=this.point(e);
        if(point.inside)this.inspectPoint(point);
      });
      this.activationBlur=()=>activate(false);
      this.activationFocus=e=>{if(e.relatedTarget&&!svg.contains(e.relatedTarget))activate(false);};
      document.addEventListener('pointerdown',this.activationPointer,true);window.addEventListener('blur',this.activationBlur);svg.addEventListener('focusout',this.activationFocus);
      svg.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='Escape'){activate(false);e.stopImmediatePropagation();return;}if(!this.interactionActive){if(e.target.closest('[data-plot-landmark]'))return;if(e.key==='Enter'||e.key===' '){activate(true);e.preventDefault();}e.stopImmediatePropagation();}},{capture:true});

      this.controls.addEventListener('click',e=>{if(e.target.closest('[data-ref-trace]')){this.toggleReference();return;}const key=e.target.closest('[data-cursor]')?.dataset.cursor;if(!key)return;if(key==='toggle')this.dual=!this.dual;else this.activeCursor=key;this.syncControls();this.drawCursor();this.onStateChange?.();});
      this.resizeObserver=new ResizeObserver(()=>{cancelAnimationFrame(this.frame);this.frame=requestAnimationFrame(()=>this.draw());});this.resizeObserver.observe(svg.parentElement);
      svg.addEventListener('wheel',event=>{
        if(!this.data.length||!this.config.scope||event.ctrlKey||event.metaKey||event.altKey)return;
        const delta=event.shiftKey?(event.deltaX||event.deltaY):event.deltaX;
        if(!delta||(!event.shiftKey&&Math.abs(delta)<=Math.abs(event.deltaY))||!this.point(event).inside)return;
        const span=this.view[1]-this.view[0],units=event.deltaMode===1?16:event.deltaMode===2?this.geometry.pw:1;
        if(this.panTo(this.view[0]+delta*units/this.geometry.pw*span,span))event.preventDefault();
        event.stopImmediatePropagation();
      },{passive:false});
      this.zoomInteraction=window.CanvasInteraction.installZoom(svg,{active:()=>this.interactionActive,accept:e=>this.point(e).inside,begin:()=>{activate(false);activate(true);},touching:()=>this.pointers.size>0,zoom:(factor,e)=>{const q=this.point(e);if(q.inside)this.zoom(factor,q.domain);}});
      svg.addEventListener('pointerdown',e=>{if(!this.interactionActive||e.ctrlKey||e.metaKey||e.altKey)return;if(e.button!==0||e.target.closest('[data-plot-landmark]'))return;const q=this.point(e);if(!q.inside)return;
        if(this.legend){svg.focus({preventScroll:true});e.preventDefault();}
        svg.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,q.x);if(this.pointers.size===2){this.pinch=Math.abs([...this.pointers.values()][0]-[...this.pointers.values()][1]);this.drag=null;}else{this.drag={x:q.x,start:this.view[0],end:this.view[1],moved:false};this.inspectPoint(q);}});
      svg.addEventListener('pointermove',e=>{if(!this.interactionActive||!this.geometry)return;const q=this.point(e);if(this.pointers.has(e.pointerId))this.pointers.set(e.pointerId,q.x);
        if(this.pointers.size===2&&this.pinch){const[a,b]=[...this.pointers.values()],distance=Math.abs(a-b);if(distance>5)this.zoom(distance/this.pinch,(this.view[0]+this.view[1])/2);this.pinch=distance;}
        else if(this.drag){const dx=q.x-this.drag.x;if(Math.abs(dx)>4)this.drag.moved=true;if(this.drag.moved){const span=this.drag.end-this.drag.start;this.panTo(this.drag.start-dx/this.geometry.pw*span,span,false);}}
        else if(!this.dual&&!this.playbackActive&&!this.lockHover&&e.pointerType==='mouse'&&q.inside)this.inspectPoint(q);
      });
      for(const type of['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(type,e=>{const moved=this.drag?.moved;this.pointers.delete(e.pointerId);this.drag=null;this.pinch=null;if(moved)this.onStateChange?.();});
      svg.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||!this.interactionActive)return;if(!this.data.length)return;const step=(this.view[1]-this.view[0])/(e.shiftKey?10:100),d=this.toDomain(this.cursor.x);
        if(['ArrowLeft','ArrowRight','Home','End','+','=','-','0'].includes(e.key))e.preventDefault();
        if(e.key==='ArrowLeft')this.inspectDomain(d-step,true);if(e.key==='ArrowRight')this.inspectDomain(d+step,true);
        if(e.key==='Home')this.inspectDomain(this.domain[0],true);if(e.key==='End')this.inspectDomain(this.domain[1],true);
        if(e.key==='+'||e.key==='=')this.zoom(1.5,d);if(e.key==='-')this.zoom(1/1.5,d);if(e.key==='0')this.fit();
      });
    }
    destroy(){this.closeWorkspaceOptions?.();this.zoomInteraction.destroy();this.activateInteraction(false);document.removeEventListener('pointerdown',this.activationPointer,true);window.removeEventListener('blur',this.activationBlur);this.svg.removeEventListener('focusout',this.activationFocus);this.resizeObserver.disconnect();cancelAnimationFrame(this.frame);this.controls.remove();this.scopeControls.remove();}
    hasActiveReference(config=this.config){
      const ref=this.referenceTrace;
      return Boolean(ref?.points.length&&config&&!config.parametric&&ref.scopeKey===config.scopeKey&&
        ref.xUnit===config.xUnit&&ref.yUnit===config.yUnit&&
        ref.logX===Boolean(config.logX)&&ref.logY===Boolean(config.logY));
    }
    toggleReference(){
      if(this.config?.parametric)return false;
      if(this.hasActiveReference())this.referenceTrace=null;
      else if(this.data.length&&this.series.length){
        const target=this.series.find(s=>s.key==='out')||this.series[0];
        const points=this.data.map(d=>({x:d.x,y:d[target.key]})).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
        if(!points.length)return false;
        this.referenceTrace={scopeKey:this.config.scopeKey,xUnit:this.config.xUnit,yUnit:this.config.yUnit,logX:Boolean(this.config.logX),logY:Boolean(this.config.logY),key:target.key,label:target.label+' · REF',color:'#64748b',points};
      }else return false;
      this.syncControls();this.draw();this.onStateChange?.();return this.hasActiveReference();
    }
    refAt(xValue){
      if(!this.hasActiveReference()||!Number.isFinite(xValue))return null;
      const pts=this.referenceTrace.points;
      if(xValue<pts[0].x||xValue>pts.at(-1).x)return null;
      let lo=0,hi=pts.length;while(lo<hi){const m=(lo+hi)>>1;if(pts[m].x<=xValue)lo=m+1;else hi=m;}
      const i=Math.max(0,lo-1),a=pts[i],b=pts[i+1];
      if(!b||a.x===xValue||b.x===a.x)return a.y;
      return a.y+(b.y-a.y)*(xValue-a.x)/(b.x-a.x);
    }
    updateActivationHint(){
      this.activationHint.textContent=!this.interactionActive?'Clicca il grafico o premi Invio per attivarlo':
        this.dual?'Scegli A o B, poi posiziona il cursore':'Grafico attivo · pizzica con due dita per zoom · Esc per uscire';
    }
    syncControls(){if(!this.controls)return;for(const b of this.controls.querySelectorAll('[data-cursor]')){const key=b.dataset.cursor;b.hidden=key!=='toggle'&&!this.dual;b.setAttribute('aria-pressed',String(key==='toggle'?this.dual:key===this.activeCursor));}const refBtn=this.controls.querySelector('[data-ref-trace]');if(refBtn){const active=this.hasActiveReference();refBtn.hidden=Boolean(this.config?.parametric);refBtn.disabled=!this.data.length;refBtn.setAttribute('aria-pressed',String(active));refBtn.textContent=active?'Rimuovi REF':'Fissa REF';}this.updateActivationHint();}
    axisFor(series){
      const traces=this.config.series,right=traces.find(trace=>trace.key==='out')||traces[1];
      return this.traceAxes.get(this.config.yUnit+':'+series.key)??(series.key===right?.key?'B':'A');
    }
    axisName(axis){
      return this.namedAxes()?(axis==='A'?'Asse sinistro':'Asse destro'):channels[axis];
    }
    namedAxes(){
      // On the real bench CH1/CH2 are physical probes, independent of screen position.
      return this.config.namedMeasurementPoints||this.config.physicalChannels;
    }
    bindLegend(legend,onTraceFocus){
      this.legend=legend;
      this.onTraceFocus=onTraceFocus;
      this.initialPlotLabel=this.svg.getAttribute('aria-label')||'Grafico interattivo';
      this.workspacePlot=true;
      const key=button=>button?.dataset?.trace||button?.dataset?.freeTrace;
      const highlight=event=>{
        const button=event.target.closest('[data-trace],[data-free-trace]');
        if(event.type==='pointerover'&&event.pointerType==='mouse')this.hoverTrace=key(button);
        if(event.type==='pointerout'&&!button?.contains(event.relatedTarget))this.hoverTrace=null;
        if(event.type==='focusin'){this.hoverTrace=null;this.focusTrace=key(button);}
        if(event.type==='focusout')this.focusTrace=null;
        this.highlightTrace();
      };
      for(const type of ['pointerover','pointerout','focusin','focusout'])legend.addEventListener(type,highlight);
    }
    highlightTrace(){
      if(!this.legend)return;
      const key=this.hoverTrace||this.focusTrace,index=this.series.findIndex(s=>s.key===key);
      this.onTraceFocus?.(key);
      const axis=index>=0&&this.splitY&&this.config.series.length>1?this.axisFor(this.series[index]):'A';
      for(const item of this.svg.querySelectorAll('[data-plot-series],[data-scale]')){
        const selected=item.hasAttribute('data-scale')?item.dataset.scale===axis:Number(item.dataset.plotSeries)===index;
        item.classList.toggle('trace-muted',index>=0&&!selected);
        item.classList.toggle('trace-emphasis',index>=0&&selected);
      }
    }
    syncLegend(){
      if(!this.legend)return;
      const split=this.config.scope&&this.splitY&&this.config.series.length>1;
      for(const button of this.legend.querySelectorAll('[data-trace],[data-free-trace]')){
        const trace=this.config.series.find(s=>s.key===(button.dataset.trace||button.dataset.freeTrace));
        if(!trace)continue;
        const label=button.dataset.traceLabel??button.getAttribute('aria-label');
        button.dataset.traceLabel=label;
        const axis=this.axisFor(trace),side=axis==='A'?'sinistra':'destra';
        const name=this.namedAxes()?(axis==='A'?'SX':'DX'):channels[axis];
        const title=split?label+' · '+(this.namedAxes()?'':name+', ')+'scala '+side:label;
        button.setAttribute('aria-label',title);button.title=title;
        if(split){
          button.dataset.axisTag=name;
          button.style.setProperty('--scale-ink',scaleInk(trace.color));
        }else delete button.dataset.axisTag;
      }
    }
    readoutStyle(label){
      if(!this.config.scope)return '';
      const trace=this.series.find(s=>s.label===label);
      return trace?' data-trace-reading style="--reading-ink:'+scaleInk(trace.color)+'"':'';
    }
    syncScope(){
      this.syncLegend();
      this.scopeControls.hidden=!this.config?.scope||!this.data.length;
      if(this.scopeControls.hidden)return;
      const horizontal=this.config.xUnit==='s'?'Tempo':this.config.xUnit==='Hz'?'Frequenza':this.config.xUnit==='V'?'Tensione':'Periodo';
      const field=this.divisionFields.querySelector('[data-division="time"]');
      field.querySelector('span').textContent=horizontal;
      field.querySelector('input').setAttribute('aria-label',horizontal+' per divisione');
      field.querySelector('select').setAttribute('aria-label','Unità '+horizontal+' per divisione');
      for(const axis of Object.keys(channels)){
        const field=this.divisionFields.querySelector('[data-division="'+axis+'"]');
        const name=!this.splitY||this.config.series.length===1?'Asse Y':this.axisName(axis);
        field.querySelector('span').textContent=name;
        field.querySelector('input').setAttribute('aria-label',name+' per divisione');
        field.querySelector('select').setAttribute('aria-label','Unità '+name+' per divisione');
      }
      this.timePan.closest('label').firstChild.textContent=horizontal==='Tempo'?'Scorri nel tempo ':'Scorri l’asse X ';
      const timeControls=this.timePan.closest('.plot-time-controls');
      timeControls.setAttribute('aria-label',horizontal==='Tempo'?'Finestra temporale':'Finestra orizzontale');
      for(const [action,name] of [['out','Allarga'],['in','Restringi']]){
        timeControls.querySelector('[data-time-zoom="'+action+'"]')?.setAttribute('aria-label',name+(horizontal==='Tempo'?' finestra temporale':' finestra orizzontale'));
      }
      this.splitButton.hidden=this.config.series.length<2;
      this.splitButton.setAttribute('aria-pressed',String(this.splitY));
      this.axisControls.hidden=this.splitButton.hidden||!this.splitY;
      this.splitButton.parentElement.hidden=this.splitButton.hidden;
      this.axisControls.replaceChildren();
      if(this.axisControls.hidden)return;
      for(const series of this.series){
        const label=document.createElement('label'),select=document.createElement('select');
        label.textContent=series.label;
        select.dataset.traceKey=series.key;
        select.setAttribute('aria-label','Asse verticale · '+series.label);
        select.innerHTML=this.namedAxes()?'<option value="A">Asse sinistro</option><option value="B">Asse destro</option>':'<option value="A">CH1 · sinistra</option><option value="B">CH2 · destra</option>';
        select.value=this.axisFor(series);
        label.append(select);this.axisControls.append(label);
      }
    }
    divisionUnit(axis){
      if(axis==='time')return this.config.logX?'decadi':this.config.xUnit||'periodi';
      return this.config.logY?'decadi':this.config.yUnit;
    }
    resetDivisionInputs(){
      for(const field of this.divisionFields.children){
        const input=field.querySelector('input');
        delete field.dataset.unitSelected;delete input.dataset.draft;input.removeAttribute('aria-invalid');
      }
      this.scaleError.textContent='';this.scaleError.hidden=true;
    }
    showScaleError(input,message){
      if(message)input.setAttribute('aria-invalid','true');else input.removeAttribute('aria-invalid');
      this.scaleError.textContent=message;this.scaleError.hidden=!message;
    }
    syncDivisions(){
      if(!this.config?.scope||!this.geometry)return;
      for(const field of this.divisionFields.children){
        const axis=field.dataset.division,step=axis==='time'?(this.view[1]-this.view[0])/timeDivisions:this.geometry.verticalSteps.get(axis);
        field.hidden=step===undefined;
        if(field.hidden)continue;
        const unit=this.divisionUnit(axis),input=field.querySelector('input'),select=field.querySelector('select');
        const scaled=['s','V','A','Hz','Ω'].includes(unit);
        const best=scaled?RCModel.scale(step,unit).factor:1;
        if(select.dataset.unit!==unit){
          select.dataset.unit=unit;
          select.innerHTML=(scaled?prefixes:[[1,'']]).map(([factor,prefix])=>`<option value="${factor}">${prefix}${unit}/div</option>`).join('');
        }
        const factor=Number(field.dataset.unitSelected)||best;
        select.value=String(factor);
        if(!input.dataset.draft)input.value=input.dataset.rendered=divisionNumber(step/factor);
      }
    }
    applyDivision(axis,live=false){
      if(!this.data.length||this.scopeControls.hidden)return;
      const field=this.divisionFields.querySelector('[data-division="'+axis+'"]'),input=field.querySelector('input');
      if(!input.dataset.draft&&input.value===input.dataset.rendered)return;
      const raw=input.value.trim().replace(',','.'),factor=Number(field.querySelector('select').value),step=Number(raw)*factor;
      const duration=this.domain[1]-this.domain[0],span=step*timeDivisions;
      if(!/^[+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)||!Number.isFinite(step)||step<1e-24||step>1e15){
        if(!live)this.showScaleError(input,'Inserisci un numero positivo per la scala.');return;
      }
      const limit=this.config.logX?duration:duration*1000;
      if(axis==='time'&&(span<duration/1000*(1-1e-9)||span>limit*(1+1e-9))){
        const unit=this.divisionUnit(axis);
        const display=value=>unit==='s'||unit==='V'?M.format(value,unit,4):divisionNumber(value)+' '+unit;
        if(!live)this.showScaleError(input,'Scala orizzontale ammessa da '+display(duration/1000/timeDivisions)+' a '+display(limit/timeDivisions)+' per divisione.');return;
      }
      if(axis!=='time'&&this.config.logY&&(step<1e-6||step>30)){
        if(!live)this.showScaleError(input,'Inserisci da 0,000001 a 30 decadi per divisione.');return;
      }
      if(live)field.dataset.unitSelected=String(factor);else delete input.dataset.draft;
      this.showScaleError(input,'');
      if(axis==='time')this.panTo((this.view[0]+this.view[1]-span)/2,span);
      else {this.verticalSteps[axis]=step;this.draw();this.onStateChange?.();}
      this.syncDivisions();
    }
    configurePhase(config){
      if(!config?.phaseSeries?.length){
        if(this.phasePlot){
          this.phasePlot.parentPlot=null;
          this.phasePlot.activateInteraction(false);
          this.phasePlot.svg.setAttribute('hidden','');
          this.svg.parentElement.classList.remove('plot-bode-stack');
        }
        return;
      }
      if(!this.phasePlot){
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.id=this.svg.id+'Phase';
        svg.setAttribute('role','img');
        svg.setAttribute('aria-label','Fase del Bode, in gradi');
        this.svg.after(svg);
        this.phasePlot=new LabPlot(svg,()=>{},()=>this.onStateChange?.());
        this.phasePlot.workspacePlot=this.workspacePlot;
        this.phasePlot.controls.remove();
        this.phasePlot.scopeControls.remove();
        svg.removeAttribute('aria-describedby');
      }
      const phase=this.phasePlot;
      phase.svg.removeAttribute('hidden');
      phase.parentPlot=null;
      this.svg.parentElement.classList.add('plot-bode-stack');
      phase.set({...config,phaseSeries:null,landmarks:null,series:config.phaseSeries,yUnit:'°',yLabel:'Fase'});
      phase.parentPlot=this;
    }
    syncHorizontal(){
      const other=this.parentPlot||(this.phasePlot?.parentPlot===this?this.phasePlot:null);
      if(!other||this.syncingHorizontal||!other.data.length)return;
      const redraw=this.view[0]!==other.view[0]||this.view[1]!==other.view[1];
      other.view=[...this.view];
      other.dual=this.dual;other.activeCursor=this.activeCursor;
      other.cursorA=this.cursorA;other.cursorB=this.cursorB;
      other.syncingHorizontal=true;
      try{
        other.syncControls();
        if(redraw)other.draw();else other.drawCursor();
      }finally{other.syncingHorizontal=false;}
    }
    clear(){
      this.hoverTrace=this.focusTrace=null;
      if(this.legend)this.svg.setAttribute('aria-label',this.initialPlotLabel);
      this.configurePhase(null);
      if(this.landmarkButton)this.landmarkButton.hidden=true;
      this.data=[];this.series=[];this.geometry=null;this.scopeControls.hidden=true;this.svg.replaceChildren();this.syncControls();
    }
    set(config){
      if(this.referenceTrace&&!this.hasActiveReference(config))this.referenceTrace=null;
      const old=this.config,sameScope=old?.scope&&config.scope&&old.scopeKey===config.scopeKey&&old.yUnit===config.yUnit&&old.logY===config.logY&&old.logX===config.logX;
      const oldData=config.scope?old?.data:this.data;
      const same=old&&(!config.scope||sameScope)&&old.logX===config.logX&&old.xUnit===config.xUnit&&oldData?.[0]?.x===config.data[0]?.x&&oldData?.at(-1)?.x===config.data.at(-1)?.x,ax=this.cursorA?.x,bx=this.cursorB?.x;
      if(!sameScope&&config.scope){this.splitY=config.defaultSplitY!==false;this.verticalSteps={};this.traceAxes.clear();this.resetDivisionInputs();}
      if(old?.landmarks!==config.landmarks)this.pinnedLandmark=null;
      if(this.landmarkButton)this.landmarkButton.hidden=!config.landmarks?.length&&!config.guides?.some(g=>g.detail);
      this.config=config;this.data=config.data;this.series=config.series.filter(s=>s.visible!==false);this.toDomain=config.logX?x=>Math.log10(x):x=>x;this.fromDomain=config.logX?x=>10**x:x=>x;
      this.trajectory=config.parametric?this.data.slice().sort((a,b)=>a.time-b.time):null;
      this.domain=(config.xRange??[this.data[0].x,this.data.at(-1).x]).map(this.toDomain);if(this.domain[0]===this.domain[1]){const gap=config.logX?.1:Math.max(Math.abs(this.domain[0])*.05,1e-9);this.domain=[this.domain[0]-gap,this.domain[1]+gap];}if(!same||(config.xRange&&(this.view[0]<this.domain[0]||this.view[1]>this.domain[1])))this.view=[...this.domain];
      this.cursorA=same?window.LabMeasurements.nearest(this.data,ax):this.data[Math.floor((this.data.length-1)*.15)];
      this.cursorB=same?window.LabMeasurements.nearest(this.data,bx):this.data[Math.floor((this.data.length-1)*.65)];
      this.cursor=this.activeCursor==='b'&&this.dual?this.cursorB:this.cursorA;this.configurePhase(config);this.syncControls();this.syncScope();this.draw();
    }
    arrangeWorkspaceControls({zoom,download,openAnalysis}){
      this.liveDivisions=true;
      this.scopeControls.querySelectorAll('[data-time-zoom]').forEach(button=>button.remove());
      const settings=document.createElement('details');
      settings.className='workspace-plot-settings';
      settings.innerHTML='<summary>Impostazioni grafico</summary><div class="workspace-plot-options"><button type="button" data-open-plot-analysis>Intervallo e risoluzione del calcolo</button></div>';
      const summary=settings.querySelector('summary'),options=settings.lastElementChild;
      options.prepend(this.scopeControls);
      if(typeof options.showPopover==='function'){
        options.setAttribute('popover','auto');
        const viewport=window.visualViewport;
        const position=()=>{
          const anchor=summary.getBoundingClientRect(),width=viewport?.width??window.innerWidth,height=viewport?.height??window.innerHeight;
          const left=viewport?.offsetLeft??0,top=viewport?.offsetTop??0;
          const menuWidth=Math.min(328,width-16),below=top+height-anchor.bottom-12,above=anchor.top-top-12;
          const narrow=width<=760,opensUp=above>=(narrow?110:200)||(below<180&&above>below);
          Object.assign(options.style,{
            width:menuWidth+'px',left:Math.max(left+8,Math.min(anchor.right-menuWidth,left+width-menuWidth-8))+'px',
            top:opensUp?'auto':Math.max(top+8,anchor.bottom+4)+'px',
            bottom:opensUp?Math.max(8,window.innerHeight-anchor.top+4)+'px':'auto',
            maxHeight:Math.max(48,Math.min(narrow?(opensUp?260:145):350,opensUp?above:below,height*.48))+'px'
          });
        };
        const stopPositioning=()=>{
          window.removeEventListener('scroll',position,true);window.removeEventListener('resize',position);
          viewport?.removeEventListener('resize',position);viewport?.removeEventListener('scroll',position);
        };
        settings.addEventListener('toggle',()=>{
          if(!settings.open){if(options.matches(':popover-open'))options.hidePopover();return;}
          position();options.showPopover();window.addEventListener('scroll',position,true);window.addEventListener('resize',position);
          viewport?.addEventListener('resize',position);viewport?.addEventListener('scroll',position);
        });
        options.addEventListener('beforetoggle',event=>{if(event.newState==='closed'){stopPositioning();settings.open=false;}});
        this.closeWorkspaceOptions=()=>{stopPositioning();if(options.matches(':popover-open'))options.hidePopover();};
      }
      settings.querySelector('button[data-open-plot-analysis]').addEventListener('click',()=>{
        settings.open=false;summary.focus({preventScroll:true});openAnalysis();
      });
      settings.addEventListener('keydown',event=>{
        if(event.key!=='Escape'||!settings.open||event.defaultPrevented)return;
        event.preventDefault();event.stopPropagation();settings.open=false;summary.focus({preventScroll:true});
      });
      this.controls.classList.add('workspace-plot-toolbar');
      this.controls.append(...zoom,settings,download);
    }
    updateSeries(series){this.config.series=series;this.series=series.filter(s=>s.visible!==false);this.syncScope();this.draw();}
    exportState(){
      if(!this.data.length||!this.view)return null;
      const point=d=>({x:d.x,index:this.data.indexOf(d)});
      return{logX:this.config.logX,xUnit:this.config.xUnit,view:this.view.map(this.fromDomain),a:point(this.cursorA),b:point(this.cursorB),dual:this.dual,activeCursor:this.activeCursor,
        ...(this.config.scope?{divisions:{unit:this.config.yUnit,steps:{...this.verticalSteps},split:this.splitY,axes:Object.fromEntries(this.traceAxes)}}:{})};
    }
    restoreState(state){
      if(!state||!this.data.length||state.logX!==this.config.logX||state.xUnit!==this.config.xUnit)return;
      const lo=this.toDomain(state.view[0]),hi=this.toDomain(state.view[1]),span=hi-lo,total=this.domain[1]-this.domain[0];
      if(Number.isFinite(lo)&&Number.isFinite(hi)&&hi>lo){
        if(this.config.scope&&lo===this.domain[0]&&span>total&&span<=total*1000)this.view=[lo,hi];
        else if(Math.min(this.domain[1],hi)>Math.max(this.domain[0],lo))this.view=[Math.max(this.domain[0],lo),Math.min(this.domain[1],hi)];
      }
      if(this.config.scope&&state.divisions?.unit===this.config.yUnit){
        const {steps,split,axes}=state.divisions;
        this.verticalSteps=Object.fromEntries(Object.entries(steps??{}).filter(([key,v])=>Object.hasOwn(channels,key)&&Number.isFinite(v)&&v>=1e-24&&v<=1e15));
        this.traceAxes=new Map(Object.entries(axes??{}).filter(([,v])=>Object.hasOwn(channels,v)));
        this.splitY=split!==false;this.syncScope();
      }
      const point=s=>this.data[s.index]?.x===s.x?this.data[s.index]:window.LabMeasurements.nearest(this.data,s.x);
      this.cursorA=point(state.a);this.cursorB=point(state.b);this.dual=state.dual;this.activeCursor=state.activeCursor;this.syncControls();this.draw();
    }
    fit(){if(!this.domain)return;this.view=[...this.domain];this.draw();this.onStateChange?.();}
    panTo(start,span,notify=true){
      start=clamp(start,this.domain[0],Math.max(this.domain[0],this.domain[1]-span));
      const end=span<=this.domain[1]-this.domain[0]?Math.min(this.domain[1],start+span):start+span;
      if(start===this.view[0]&&end===this.view[1])return false;
      this.view=[start,end];this.draw();if(notify)this.onStateChange?.();return true;
    }
    zoom(factor,anchor=(this.view[0]+this.view[1])/2){const old=this.view[1]-this.view[0],total=this.domain[1]-this.domain[0],span=clamp(old/factor,total/1000,Math.max(total,old)),fraction=(anchor-this.view[0])/old;this.panTo(anchor-span*fraction,span);}
    point(e){const b=this.svg.getBoundingClientRect(),g=this.geometry;if(!g)return{inside:false};const x=(e.clientX-b.left)*g.w/b.width,y=(e.clientY-b.top)*g.h/b.height;return{x,y,domain:this.view[0]+(x-g.left)/g.pw*(this.view[1]-this.view[0]),inside:x>=g.left&&x<=g.w-g.right&&y>=g.top&&y<=g.h-g.bottom};}
    inspectPoint(point){
      const {x,traceY}=this.geometry,y=traceY.get('out');
      if(!this.trajectory||!y){this.inspectDomain(point.domain);return;}
      let closest=null,distance=Infinity;
      for(const row of this.data){
        const square=(x(row.x)-point.x)**2+(y(row.out)-point.y)**2;
        if(square<distance){closest=row;distance=square;}
      }
      this.inspectDomain(point.domain,false,closest);
    }
    inspectDomain(d,reveal=false,sample=null){d=clamp(d,...this.domain);this.cursor=sample??window.LabMeasurements.nearest(this.data,this.fromDomain(d));if(this.dual&&this.activeCursor==='b')this.cursorB=this.cursor;else this.cursorA=this.cursor;
      if(reveal&&(d<this.view[0]||d>this.view[1])){const span=this.view[1]-this.view[0],start=clamp(d-span/2,this.domain[0],this.domain[1]-span);this.view=[start,start+span];this.draw();}else this.drawCursor();
      this.onStateChange?.();
    }
    inspectSample(index){if(!Number.isInteger(index)||!this.data[index])return false;this.activeCursor='a';this.cursorA=this.cursor=this.data[index];const x=this.toDomain(this.cursor.x),span=this.view[1]-this.view[0];if(x<this.view[0]||x>this.view[1]){const start=clamp(x-span/2,this.domain[0],this.domain[1]-span);this.view=[start,start+span];this.draw();}else this.drawCursor();this.syncControls();this.onStateChange?.();return true;}
    setFraction(f){this.inspectDomain(this.domain[0]+clamp(f,0,1)*(this.domain[1]-this.domain[0]),true);}
    exportSVG(width,height,options){
      const target=this.svg.cloneNode(false);
      this.draw({target,width,height,...options});
      return target;
    }
    draw(exportView){
      if(!this.data.length)return;
      const series=exportView?.series??this.series;
      const split=this.config.scope&&this.splitY&&(exportView?.series?series.length:this.config.series.length)>1;
      const groups=split?['A','B'].map(axis=>({axis,traces:series.filter(s=>this.axisFor(s)===axis)})).filter(g=>g.traces.length):[{axis:'A',traces:series}];
      const rect=exportView??(this.svg.parentElement.classList?.contains('plot-bode-stack')?this.svg:this.svg.parentElement).getBoundingClientRect(),w=Math.max(250,rect.width),h=Math.max(140,rect.height);
      const widescreen=Boolean(exportView&&w>=1400),style=exportView?.profile;
      const workspace=!exportView&&this.workspacePlot;
      const liveScope=workspace&&this.config.scope;
      const scaleMargin=w<450?47:60;
      const left=liveScope?(groups[0]?.axis==='B'?22:scaleMargin):style?(exportView.compactReport?120:widescreen?122:102):widescreen?102:split?68:60;
      const right=groups.some(g=>g.axis==='B')?(liveScope?scaleMargin:left):style?36:widescreen?44:24;
      const view=exportView?.view??this.view,bands=exportView?.bands;
      const x=value=>left+(this.toDomain(value)-view[0])/(view[1]-view[0])*(w-left-right);
      const points=exportView||!this.showLandmarks?[]:[...(this.config.guides||[]),
        ...(this.config.landmarks||[]).filter(mark=>series.some(s=>s.key===mark.key))];
      // Share the top row only if the channel headings and all visible markers fit.
      const headingWidth=Math.min(190,(w-12)/groups.length);
      const labelWidth=points.filter(m=>m.detail&&x(m.x)>=left&&x(m.x)<=w-right)
        .reduce((width,m)=>width+17+m.detail.length*6.8,0);
      let inset=0,offset=0;
      if(liveScope&&w>=2*headingWidth+labelWidth+12){
        inset=headingWidth+6-Math.min(left,right);
      }else if(liveScope){
        // On small screens the second row can also use the margins above the ticks.
        inset=clamp(Math.floor((w-left-right-labelWidth)/2),6-Math.min(left,right),0);
        offset=24;
      }else if(workspace&&this.config.logX)inset=32;
      const labels=labelPositions(points,x,left,w-right,inset,offset);
      const top=style?(split?33:15):widescreen?32:Math.max(liveScope?30:21,...[...labels.values()].map(slot=>slot.y+26));
      const bottom=style?(exportView.hideX?14:widescreen?64:57):widescreen?56:workspace?42:35;
      const pw=w-left-right,ph=h-top-bottom,styleTick=widescreen?10:7;
      const rootStyle=style==='root';
      const axisFont=style?(exportView.compactReport?25:widescreen?23:18):11;
      const previewBudget=this.config.densePreview&&(!exportView||exportView.preview)?Math.max(320,Math.round(pw*1.35)):Infinity;
      let shown=0;
      const logY=this.config.logY,domainY=logY?Math.log10:v=>v;
      const validY=v=>Number.isFinite(v)&&(!logY||v>0);
      const visible=this.data.filter(d=>this.toDomain(d.x)>=view[0]&&this.toDomain(d.x)<=view[1]);
      const viewSamples=visible.length?visible:view.map(v=>window.LabMeasurements.nearest(this.data,this.fromDomain(v)));
      const extentSamples=split?this.data:viewSamples;
      const traceY=new Map();
      const verticalSteps=new Map(),scope=this.config.scope,activeRef=exportView?.includeReference!==false&&this.hasActiveReference()?this.referenceTrace:null;
      const refTarget=activeRef?(series.find(s=>s.key===activeRef.key)||series.find(s=>s.key==='out')||series[0]):null;
      const refAxis=refTarget?this.axisFor(refTarget):'A';
      if(!exportView)this.geometry={w,h,left,right,top,bottom,pw,ph,x,traceY,validY,verticalSteps,scales:[]};
      const num=v=>scaleNumber.format(v);
      let html=`<defs><clipPath id="${this.svg.id}-clip"><rect x="${left}" y="${top}" width="${pw}" height="${ph}"/></clipPath></defs>`;
      for(const [index,{axis,traces}] of groups.entries()){
        let min=Infinity,max=-Infinity;
        const manual=this.verticalSteps[axis];
        const extentTraces=this.config.sharedComparisonSeries??(scope&&this.config.sharedAutoY&&manual===undefined?series:traces);
        for(const sample of extentSamples)for(const series of extentTraces){
          const value=sample[series.key];
          if(!validY(value))continue;
          const sigma=series.sigmaKey&&Number.isFinite(sample[series.sigmaKey])?sample[series.sigmaKey]:0;
          const low=value-sigma;
          min=Math.min(min,domainY(validY(low)?low:value));
          max=Math.max(max,domainY(value+sigma));
        }
        if(activeRef&&(axis===refAxis||groups.length===1)){
          for(const pt of activeRef.points){
            if(!split&&(this.toDomain(pt.x)<view[0]||this.toDomain(pt.x)>view[1]))continue;
            if(validY(pt.y)){min=Math.min(min,domainY(pt.y));max=Math.max(max,domainY(pt.y));}
          }
        }
        if(!Number.isFinite(min)){min=-1;max=1;}
        if(bands){min=Math.min(min,-2);max=Math.max(max,2);}
        let step,origin;
        if(scope){
          ({origin,step}=verticalRange(min,max,manual));
          if(manual!==undefined&&this.config.centerManualYAtZero)origin=0;
          min=origin-step*verticalDivisions/2;max=origin+step*verticalDivisions/2;
          verticalSteps.set(axis,step);
        }else{
          if(!logY&&!this.config.noZero){min=Math.min(min,0);max=Math.max(max,0);}
          if(max-min<1e-15){const padding=logY?.25:1;min-=padding;max+=padding;}
          const gap=(max-min)*.1;min-=gap;max+=gap;
        }
        const y=scope?v=>top+(.5-(domainY(v)-origin)/step/verticalDivisions)*ph:v=>top+(max-domainY(v))/(max-min)*ph;
        const yScale=exportView?.yDisplay??(logY||this.config.plainY||['dB','°'].includes(this.config.yUnit)?
          {factor:1,unit:this.config.yUnit}:RCModel.scale(Math.max(Math.abs(min),Math.abs(max)),this.config.yUnit));
        if(bands)bands.forEach((fill,i)=>{
          const level=2-i;
          html+=`<rect data-residual-band="${level}" x="${left}" y="${y(level)}" width="${pw}" height="${y(-level)-y(level)}" fill="${fill}"/>`;
        });
        for(const s of traces)traceY.set(s.key,y);
        if(activeRef&&(axis===refAxis||groups.length===1))traceY.set('__ref__',y);
        const atRight=axis==='B',edge=atRight?w-right:left,labelX=edge+(atRight?9:-9),anchor=atRight?'start':'end';
        const signal=traces.length===1?traces[0]:null;
        const ink=scaleInk(signal?.color);
        let scaleMarkup='';
        const decades=logY&&!scope?Array.from({length:Math.max(0,Math.floor(max)-Math.ceil(min)+1)},(_,i)=>10**(Math.ceil(min)+i)):[];
        const yticks=scope?Array.from({length:verticalDivisions+1},(_,i)=>origin+(i-verticalDivisions/2)*step):logY?(decades.length>=2?decades:ticks(min,max,4).map(v=>10**v)):ticks(min,max,exportView?.compactReport&&this.config.residual?2:4);
        for(const [i,v] of yticks.entries()){
          const py=scope?top+(verticalDivisions-i)/verticalDivisions*ph:y(v);
          const zero=!logY&&(scope?Math.abs(v)<step*1e-10:v===0);
          const tickLabel=logY?(scope?M.format(10**v,this.config.yUnit,3):Number(v.toPrecision(2)).toExponential().replace('e-','e−')):num((zero?0:v)/yScale.factor);
          if(index===0&&!rootStyle)html+=`<path data-plot-grid="" d="M${left},${py}H${w-right}" stroke="${zero?'#dce3ed':'#edf1f6'}"/>`;
          if(style){
            const direction=(atRight?-1:1)*(rootStyle?1:-1);
            html+=`<path data-plot-tick="" d="M${edge},${py}h${direction*styleTick}" stroke="#111"/>`;
            if(rootStyle&&!logY&&i<yticks.length-1){
              const next=y(yticks[i+1]);
              for(let j=1;j<5;j++)html+=`<path data-plot-tick="" d="M${edge},${py+(next-py)*j/5}h${direction*styleTick*.54}" stroke="#111"/>`;
            }
          }else if(liveScope){
            scaleMarkup+=`<path d="M${edge},${py}h${(atRight?1:-1)*(zero?7:4)}" stroke="${ink}" stroke-opacity="${zero?1:.6}" stroke-width="${zero?2:1}"/>`;
          }else if(split)html+=`<path d="M${edge},${py}h${atRight?5:-5}" stroke="#8496b1"/>`;
          const nearZero=liveScope&&min<=0&&max>=0&&!zero&&ph/verticalDivisions<17&&Math.abs(v)<step*1.01;
          if(!nearZero&&(!scope||i%2===0||zero)){
            if(liveScope)scaleMarkup+=`<text class="scale-tick${zero?' scale-zero':''}" x="${labelX}" y="${py+4}" text-anchor="${anchor}"${readableLength(tickLabel,scaleMargin-12,12)}>${tickLabel}</text>`;
            else html+=`<text x="${labelX}" y="${py+4}" text-anchor="${anchor}">${tickLabel}</text>`;
          }
        }
        const quantity=exportView?.yLabel||this.config.yLabel||(workspace&&this.config.logX?(this.config.yUnit==='°'?'Fase':'Modulo'):'');
        const suffix=yScale.unit&&(rootStyle?'['+yScale.unit+']':'('+yScale.unit+')');
        const unit=quantity?[quantity,suffix].filter(Boolean).join(' '):yScale.unit;
        const channel=scope?(this.splitY?this.axisName(axis):this.config.namedMeasurementPoints?'Asse Y':'Y')+' · ':'';
        if(liveScope){
          const caption=signal?signal.label.split(' · ')[0]:traces.length+' tracce';
          const name=split&&!this.namedAxes()?channels[axis]:'';
          const main=split||signal?[name,caption].filter(Boolean).join(' · '):'Scala comune';
          const full=main+' ('+unit+')',short=(name||this.axisName(axis))+' · '+unit;
          const swatch=signal&&w>=340?25:0;
          const width=headingWidth-swatch-6;
          const title=full.length*6.6<=width?full:name?short:main+' · '+unit;
          const detail=(atRight?'Scala destra':'Scala sinistra')+' · '+(name?name+' · ':'')+traces.map(t=>t.label).join(', ')+' ('+unit+')';
          const offset=atRight?w-6:6,dir=atRight?-1:1;
          const sample=swatch?`<path d="M${offset},11h${dir*19}" fill="none" stroke="${signal.color}" stroke-width="2.6" stroke-linecap="round"${signal.dash?' stroke-dasharray="'+signal.dash+'"':''}/>`:'';
          html+=`<g data-scale="${axis}" style="--scale-ink:${ink}"><title>${escapePlot(detail)}</title>
            <path d="M${edge},${top}V${top+ph}" stroke="${ink}" stroke-opacity=".5" stroke-width="1.5"/>
            ${scaleMarkup}${sample}
            <text data-y-axis="${axis}" class="axis-unit" x="${offset+dir*swatch}" y="15.5" text-anchor="${atRight?'end':'start'}"${readableLength(title,width,12)}>${escapePlot(title)}</text></g>`;
          this.geometry.scales.push({axis,signal,edge,ink,detail,factor:yScale.factor});
        }else if(style&&!split){
          const yPosition=rootStyle?top+2:top+ph/2,axisX=widescreen?31:22;
          html+=`<text transform="translate(${axisX} ${yPosition}) rotate(-90)" text-anchor="${rootStyle?'end':'middle'}" class="axis-unit"${readableLength(unit,ph-6,axisFont)}>${escapePlot(unit)}</text>`;
        }else html+=`<text x="${atRight?w-8:8}" y="${widescreen?23:12}" text-anchor="${atRight?'end':'start'}" class="axis-unit" data-y-axis="${axis}"${readableLength(channel+unit,split?w*.43:w-20,axisFont)}>${channel}${escapePlot(unit)}</text>`;
        if(split&&!liveScope){
          const spacing=Math.min(21,(pw/2-10)/traces.length);
          for(const [i,s] of traces.entries()){
            const direction=atRight?-1:1,start=edge+direction*(5+i*spacing),length=direction*spacing*.72;
            html+=`<path d="M${start},17h${length}" stroke="${s.color}" stroke-width="2.5"${s.dash?' stroke-dasharray="'+s.dash+'"':''}/>`;
          }
        }
      }
      let xticks;
      if(scope)xticks=Array.from({length:timeDivisions+1},(_,i)=>this.fromDomain(view[0]+i*(view[1]-view[0])/timeDivisions));
      else if(this.config.logX){
        const first=Math.ceil(view[0]),last=Math.floor(view[1]);
        xticks=last-first>=1?Array.from({length:last-first+1},(_,i)=>10**(first+i)):
          ticks(this.fromDomain(view[0]),this.fromDomain(view[1]),5);
      }else xticks=ticks(...view,Math.max(3,Math.floor(pw/(widescreen?170:100))));
      const timeScale=exportView?.xDisplay??RCModel.scale(view[1]-view[0],this.config.xUnit);
      if(liveScope)this.geometry.timeScale=timeScale;
      const tickEvery=scope?pw<420?5:pw<700?2:1:1;
      const tickLabels=xticks.map(v=>this.config.logX?M.format(v,this.config.xUnit):num(v/timeScale.factor));
      let lastEdge=-Infinity;
      for(const [i,v] of xticks.entries()){
        if(rootStyle){
          html+=`<path data-plot-tick="" d="M${x(v)},${h-bottom}v${-styleTick}" stroke="#111"/>`;
          if(!this.config.logX&&i<xticks.length-1){
            const next=x(xticks[i+1]);
            for(let j=1;j<5;j++)html+=`<path data-plot-tick="" d="M${x(v)+(next-x(v))*j/5},${h-bottom}v${-styleTick*.54}" stroke="#111"/>`;
          }
        }else if(style)html+=`<path data-plot-tick="" d="M${x(v)},${h-bottom}v${styleTick}" stroke="#111"/>`;
        if(!rootStyle)html+=`<path data-plot-grid="" d="M${x(v)},${top}V${h-bottom}" stroke="#f0f3f7"/>`;
        if(exportView?.hideX||i%tickEvery!==0)continue;
        const label=tickLabels[i],half=label.length*3.75;
        const center=workspace?clamp(x(v),half+2,w-half-2):x(v);
        if(workspace){
          // Leave every grid line in place, but reserve room for the last tick label.
          const end=xticks.length-1,finalHalf=tickLabels[end].length*3.75;
          const limit=Math.min(x(xticks[end]),w-finalHalf-2)-finalHalf-6;
          if(center-half<lastEdge+6||i>0&&i<end&&center+half>limit)continue;
          lastEdge=center+half;
        }
        html+=`<text${liveScope?' class="time-tick"':''} x="${center}" y="${h-bottom+(widescreen?26:workspace?18:22)}" text-anchor="middle">${label}</text>`;
      }
      const xLabel=(exportView?.xLabel||this.config.xLabel)+(this.config.logX||!timeScale.unit?'':rootStyle?' ['+timeScale.unit+']':' ('+timeScale.unit+')');
      if(!exportView?.hideX)html+=`<text x="${style&&!rootStyle?left+pw/2:w-right}" y="${h-(style?6:widescreen?4:workspace?5:2)}" text-anchor="${style&&!rootStyle?'middle':'end'}" class="axis-unit"${readableLength(xLabel,pw-8,axisFont)}>${escapePlot(xLabel)}</text>`;
      html+=`<g clip-path="url(#${this.svg.id}-clip)">`;
      const badges=[];
      const badge=(mark,py)=>{
        const slot=labels.get(mark);
        if(!slot)return;
        const {start,width,y}=slot,px=x(mark.x),text=mark.detail,mid=start+width/2;
        const anchor=clamp(px,start+5,start+width-5);
        badges.push(`<g class="plot-value" pointer-events="none">
          <path d="M${anchor},${y+19}L${px},${top}V${py}" stroke="#819bce" stroke-dasharray="3 3" fill="none"/>
          <rect x="${start}" y="${y}" width="${width}" height="19" rx="4"/>
          <text x="${mid}" y="${y+13.5}" text-anchor="middle"${readableLength(text,width-9,11)}>${escapePlot(text)}</text>
        </g>`);
      };
      for(const guide of (exportView?.includeGuides===false?[]:this.config.guides)||[]){
        const domain=this.toDomain(guide.x);
        if(domain<view[0]||domain>view[1])continue;
        const px=x(guide.x),detail=!exportView&&this.showLandmarks&&guide.detail;
        html+=`<path d="M${px},${top+(detail?0:13)}V${h-bottom}" stroke="#aabede" stroke-dasharray="3 5"/>`;
        if(detail)badge(guide,top);
        else html+=`<text x="${px+5}" y="${top+10}" class="guide-text">${escapePlot(guide.label)}</text>`;
      }
      if(activeRef&&traceY.has('__ref__')){
        const yRef=traceY.get('__ref__'),samples=activeRef.points;let refPath='',started=false;
        for(let i=0;i<samples.length;i++){
          const pt=samples[i];if(!validY(pt.y)){started=false;continue;}
          const domain=this.toDomain(pt.x);
          if(domain<view[0]&&i+1<samples.length&&this.toDomain(samples[i+1].x)<view[0])continue;
          if(domain>view[1]&&i>0&&this.toDomain(samples[i-1].x)>view[1])continue;
          refPath+=(started?'L':'M')+x(pt.x).toFixed(2)+','+yRef(pt.y).toFixed(2);started=true;
        }
        if(refPath)html+=`<path class="plot-ref-trace" d="${refPath}" stroke="${activeRef.color}" stroke-width="1.8" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="6 4"/>`;
      }
      if(this.config.residual&&groups.length===1){
        const y=traceY.get(series[0]?.key);
        if(y)html+=`<path data-plot-zero="" d="M${left},${y(0)}H${w-right}" stroke="#475569" stroke-dasharray="5 4"/>`;
      }
      for(const [index,s] of series.entries()){
        const y=traceY.get(s.key),ordered=this.trajectory||this.data;
        html+=`<g data-plot-series="${index}">`;
        if(s.line!==false){
          const selected=s.sparse?ordered.filter(row=>Object.hasOwn(row,s.key)):ordered;
          const samples=samplePreview(selected,s.key,previewBudget);
          let path='',started=false;
          for(let i=0;i<samples.length;i++){
            const d=samples[i];if(!validY(d[s.key])){started=false;continue;}
            const domain=this.toDomain(d.x);
            if(!this.trajectory&&domain<view[0]&&i+1<samples.length&&this.toDomain(samples[i+1].x)<view[0])continue;
            if(!this.trajectory&&domain>view[1]&&i>0&&this.toDomain(samples[i-1].x)>view[1])continue;
            path+=(started?'L':'M')+x(d.x).toFixed(2)+','+y(d[s.key]).toFixed(2);started=true;
          }
          html+=`<path data-plot-line="" d="${path}" stroke="${s.color}" stroke-width="${s.key==='out'?2.4:1.7}" fill="none" stroke-linejoin="round" stroke-linecap="round"${s.dash?' stroke-dasharray="'+s.dash+'"':''}${this.config.namedMeasurementPoints?' data-measure-curve="'+s.key+'"':''}/>`;
        }
        if(s.points===true||s.sigmaKey){
          const observations=visible.filter(d=>validY(d[s.key])),markers=samplePreview(observations,s.key,previewBudget);
          if(s.points)shown=Math.max(shown,markers.length);
          for(const d of markers){
            const px=x(d.x),py=y(d[s.key]),sigma=d[s.sigmaKey];
            if(s.sigmaKey&&Number.isFinite(sigma)&&sigma>0&&validY(d[s.key]-sigma)){
              const a=y(d[s.key]-sigma),b=y(d[s.key]+sigma);
              html+=`<path data-plot-error="" d="M${px},${a}V${b}M${px-(style?5:3)},${a}h${style?10:6}M${px-(style?5:3)},${b}h${style?10:6}" stroke="${s.color}" stroke-width="1" fill="none"/>`;
            }
            if(s.points===true)html+=`<circle cx="${px}" cy="${py}" r="${style?(widescreen?5.4:4.2):2.6}" fill="${s.color}" stroke="white" stroke-width=".7"/>`;
          }
        }
        html+='</g>';
      }
      if(this.showLandmarks)for(const [i,mark] of (this.config.landmarks||[]).entries()){
        const y=traceY.get(mark.key),domain=this.toDomain(mark.x),fixed=this.pinnedLandmark===i;
        if(!y||!validY(mark.y)||domain<view[0]||domain>view[1]||exportView&&!fixed)continue;
        const px=x(mark.x),py=y(mark.y);
        if(py<top||py>h-bottom)continue;
        const label=mark.label.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
        if(!exportView&&mark.detail)badge(mark,Math.max(top,py-7));
        const labelX=Math.min(px+9,w-right),anchor=px>w-right-115?'end':'start';
        html+=`<g class="plot-landmark"${exportView?'':` data-plot-landmark="${i}" role="button" tabindex="0" aria-label="${label}" aria-pressed="${fixed}"`}><title>${label}</title><circle cx="${px}" cy="${py}" r="6" fill="${fixed?'#4264ef':'white'}" stroke="#4264ef" stroke-width="2"/>${fixed&&(exportView||!mark.detail)?`<text x="${anchor==='end'?px-9:labelX}" y="${py<top+22?py+18:py-9}" text-anchor="${anchor}" fill="#243359" stroke="white" paint-order="stroke" stroke-width="3" font-size="12">${label}</text>`:''}</g>`;
      }
      html+=`<g id="${this.svg.id}-cursor"></g></g>${badges.join('')}`;
      if(liveScope)html+=`<g id="${this.svg.id}-scale-cursor" data-scale-readings="" aria-hidden="true" pointer-events="none"></g>`;
      const target=exportView?.target??this.svg;
      target.setAttribute('viewBox',`0 0 ${w} ${h}`);target.innerHTML=html;
      if(exportView)return;
      if(this.legend)this.svg.setAttribute('aria-label',[...this.geometry.scales.map(s=>s.detail),this.initialPlotLabel].join('. '));
      this.displayedPoints=shown;this.highlightTrace();this.drawCursor();
      if(this.config.scope){
        this.syncDivisions();
        const travel=this.domain[1]-this.domain[0]-(this.view[1]-this.view[0]);
        this.timePan.value=travel>0?String(Math.round(1000*clamp((this.view[0]-this.domain[0])/travel,0,1))):'500';
        this.timePan.setAttribute('aria-valuetext',this.view.map(t=>M.format(this.fromDomain(t),this.config.xUnit,4)).join(' – '));
      }
    }
    drawScaleReadings(){
      const g=this.geometry;
      if(!g?.scales.length)return;
      const layer=this.svg.querySelector('[data-scale-readings]');
      if(!layer)return;
      const d=this.cursor,x=g.x(d.x),active=this.interactionActive&&x>=g.left&&x<=g.w-g.right;
      let html='';
      for(const {axis,signal,edge,ink,factor} of g.scales){
        if(!signal)continue;
        const value=d[signal.key],y=g.traceY.get(signal.key)(value);
        const show=active&&g.validY(value)&&y>=g.top&&y<=g.top+g.ph;
        for(const tick of this.svg.querySelectorAll('[data-scale="'+axis+'"] .scale-tick')){
          tick.classList.toggle('reading-covered',show&&Math.abs(Number(tick.getAttribute('y'))-4-y)<18);
        }
        if(!show)continue;
        const right=axis==='B',width=(right?g.right:g.left)-5,start=right?edge+4:1;
        const text=readingNumber(value/factor);
        html+=`<g data-reading-axis="${axis}"><path d="M${edge},${y}H${x}" stroke="${ink}" stroke-opacity=".68" stroke-dasharray="3 4"/>
          <rect x="${start}" y="${y-10}" width="${width}" height="20" rx="4" fill="${ink}"/>
          <text x="${start+width/2}" y="${y+4}" text-anchor="middle"${readableLength(text,width-6,12)}>${text}</text></g>`;
      }
      const time=readingNumber(d.x/g.timeScale.factor)+' '+g.timeScale.unit;
      const width=Math.max(54,time.length*7.5+12),center=clamp(x,width/2+4,g.w-width/2-4);
      for(const tick of this.svg.querySelectorAll('.time-tick')){
        const gap=width/2+tick.textContent.length*4+4;
        tick.classList.toggle('reading-covered',active&&Math.abs(Number(tick.getAttribute('x'))-center)<gap);
      }
      if(active){
        const top=g.h-g.bottom+4;
        html+=`<g data-reading-time=""><rect x="${center-width/2}" y="${top}" width="${width}" height="19" rx="4" fill="#334e76"/>
          <text x="${center}" y="${top+13.5}" text-anchor="middle">${escapePlot(time)}</text></g>`;
      }
      layer.innerHTML=html;
    }
    drawCursor(){
      if(!this.geometry||!this.cursorA||!this.data.length)return;
      this.cursor=this.dual&&this.activeCursor==='b'?this.cursorB:this.cursorA;
      const g=this.geometry,root=this.svg.querySelector('#'+this.svg.id+'-cursor');if(!root)return;
      const markers=this.dual?[['A',this.cursorA,'#4264ef'],['B',this.cursorB,'#d48b22']]:[['',this.cursorA,'#8394b7']];
      const activeRef=this.hasActiveReference()&&g.traceY.has('__ref__')?this.referenceTrace:null;
      root.innerHTML=markers.map(([label,d,color])=>{
        if(this.toDomain(d.x)<this.view[0]||this.toDomain(d.x)>this.view[1])return'';
        const x=g.x(d.x),refVal=activeRef?this.refAt(d.x):null,refDot=activeRef&&g.validY(refVal)?`<circle cx="${x}" cy="${g.traceY.get('__ref__')(refVal)}" r="3.2" fill="white" stroke="${activeRef.color}" stroke-width="1.6"/>`:'';
        return`<path d="M${x},${g.top}V${g.h-g.bottom}" stroke="${color}" stroke-dasharray="3 4"/><text x="${x+5}" y="${g.top+12}" style="fill:${color};font-weight:600">${label}</text>`+refDot+this.series.filter(s=>g.validY(d[s.key])).map(s=>`<circle cx="${x}" cy="${g.traceY.get(s.key)(d[s.key])}" r="3.4" fill="${s.color}" stroke="white" stroke-width="1.5"/>`).join('');
      }).join('');
      this.drawScaleReadings();
      this.onCursor(this.cursor,(this.toDomain(this.cursor.x)-this.domain[0])/(this.domain[1]-this.domain[0]),this.dual?{a:this.cursorA,b:this.cursorB,active:this.activeCursor}:null);
      this.syncHorizontal();
      if(activeRef&&!this.dual&&['plot','freePlot'].includes(this.svg.id)){
        const readout=this.svg.ownerDocument?.getElementById(this.svg.id==='freePlot'?'freeReadout':'readout'),refVal=this.refAt(this.cursor.x);
        if(readout&&Number.isFinite(refVal)){
          const make=(title,val)=>{const item=this.svg.ownerDocument.createElement('div'),span=this.svg.ownerDocument.createElement('span'),strong=this.svg.ownerDocument.createElement('strong');item.className='readout-item';span.textContent=title;strong.textContent=M.format(val,this.config.yUnit,4);item.append(span,strong);readout.append(item);};
          make(activeRef.label,refVal);
          const live=this.cursor[activeRef.key];
          if(Number.isFinite(live))make('Δ rispetto a REF',live-refVal);
        }
      }
    }

  }
  LabPlot.residualConfig=function(rows,references,axes){
    const comparable=rows.filter(row=>references.some(ref=>Number.isFinite(row[ref.key])));
    const positive=row=>Number.isFinite(row.sigma)&&row.sigma>0;
    const normalized=axes.requireNormalized||comparable.some(positive);
    const data=rows.map(row=>({...row,...Object.fromEntries(references.map(({key})=>{
      const raw=row[key];
      const value=normalized&&Number.isFinite(raw)?(positive(row)?raw/row.sigma:NaN):raw;
      return [key,Number.isFinite(value)?value:null];
    }))}));
    const omitted=normalized?comparable.filter(row=>!positive(row)).length:0;
    const note=!comparable.length?'Nessun residuo disponibile nell’intervallo.':axes.requireNormalized&&!comparable.some(positive)?'Per visualizzare i residui normalizzati, associa in Verifica colonne una colonna con u standard positiva.':normalized?'Residui divisi per l’incertezza standard della misura.'+
      (omitted?' Punti senza incertezza standard positiva omessi dai residui: '+omitted+'.':''):
      'Residui nelle unità della misura. Per normalizzarli serve un’incertezza standard positiva.';
    return {...axes,data:normalized?data.map(row=>({...row,normalizedSigma:positive(row)?1:null})):data,logY:false,noZero:false,residual:true,yUnit:normalized?'':axes.yUnit,
      yLabel:normalized?'Scarto / u':'Scarto',plainY:normalized,
      series:references.map(ref=>({...ref,points:true,line:false,sigmaKey:normalized?'normalizedSigma':'sigma'})),note};
  };
  LabPlot.samplePreview=samplePreview;
  window.LabPlot=LabPlot;
})();
