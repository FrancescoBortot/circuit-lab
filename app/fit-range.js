(() => {
  'use strict';
  class FitRange {
    constructor(prefix,{read,write,fields,format,commit}){
      this.read=read;this.write=write;this.format=format;this.commit=commit;
      const element=suffix=>document.getElementById(prefix+suffix);
      this.host=element('Window');this.samples=element('WindowSamples');this.shade=element('WindowShade');
      this.limits=element('WindowLimits');this.readout=element('WindowReadout');
      this.handles=[element('Start'),element('End')];
      this.points=[];
      this.handles.forEach((handle,index)=>{
        handle.addEventListener('pointerdown',()=>{this.cancelledHandle=null;this.before=fields.map(field=>field.value);});
        const cancel=()=>{
          if(!this.before)return;
          fields.forEach((field,i)=>{field.value=this.before[i];});
          this.before=null;this.cancelledHandle=handle;
          this.draw();
        };
        handle.addEventListener('pointercancel',cancel);
        handle.addEventListener('keydown',event=>{
          if(event.key==='Escape'&&this.before){event.preventDefault();event.stopPropagation();cancel();}
          else if(event.key.startsWith('Arrow')||['Home','End','PageUp','PageDown'].includes(event.key))this.cancelledHandle=null;
        });
        handle.addEventListener('input',()=>{
          if(this.cancelledHandle===handle){this.draw();return;}
          const other=Number(this.handles[1-index].value),value=Number(handle.value);
          const position=index===0?Math.min(value,Math.max(0,other-1)):Math.max(value,Math.min(1000,other+1));
          const limit=position===1000?this.hi:this.lo+(this.hi-this.lo)*position/1000;
          this.write(index,limit);this.draw();
        });
        handle.addEventListener('change',()=>{if(this.cancelledHandle===handle){this.cancelledHandle=null;this.draw();return;}this.before=null;this.commit();});
      });
    }
    static markup(prefix){
      return `<section id="${prefix}Window" class="rc-fit-window" hidden aria-labelledby="${prefix}WindowTitle"><h3 id="${prefix}WindowTitle">Intervallo del fit</h3><div class="rc-fit-window-track"><svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><rect id="${prefix}WindowShade" y="0" height="100" fill="#e1e9ff"/><path id="${prefix}WindowSamples" fill="none" stroke="#52617a" stroke-width="2.6" stroke-linecap="round" vector-effect="non-scaling-stroke"/><path id="${prefix}WindowLimits" fill="none" stroke="#4264ef" vector-effect="non-scaling-stroke"/></svg><input id="${prefix}Start" type="range" min="0" max="1000" value="0" aria-label="Inizio del tratto di fit"><input id="${prefix}End" type="range" min="0" max="1000" value="1000" aria-label="Fine del tratto di fit"></div><p id="${prefix}WindowReadout" class="rc-chart-readout"></p></section>`;
    }
    update(points){
      if(this.points!==points){
        this.points=points;
        const lo=this.lo=points.reduce((value,p)=>Math.min(value,p.x),Infinity),
          hi=this.hi=points.reduce((value,p)=>Math.max(value,p.x),-Infinity);
        this.host.hidden=!(hi>lo);
        if(this.host.hidden)return;
        const low=points.reduce((v,p)=>Math.min(v,p.y),Infinity),high=points.reduce((v,p)=>Math.max(v,p.y),-Infinity);
        const stride=Math.max(1,Math.ceil(points.length/900));
        this.samples.setAttribute('d',points.map((p,i)=>{
          if(i%stride&&i!==points.length-1)return '';
          const x=1000*(p.x-lo)/(hi-lo),y=high>low?94-88*(p.y-low)/(high-low):50;
          return 'M'+x.toFixed(2)+','+y.toFixed(2)+'h0.5';
        }).join(''));
      }
      this.draw();
    }
    draw(){
      if(this.host.hidden)return;
      const [start,end]=this.read(),lo=this.lo,hi=this.hi;
      const position=(x,fallback)=>Number.isFinite(x)?Math.max(0,Math.min(1000,Math.round(1000*(x-lo)/(hi-lo)))):fallback;
      const left=position(start,0),right=position(end,1000),from=start??lo,to=end??hi;
      for(const [index,value] of [left,right].entries()){
        this.handles[index].value=value;
        this.handles[index].setAttribute('aria-valuetext',this.format(index?to:from));
      }
      this.shade.setAttribute('x',left);this.shade.setAttribute('width',Math.max(0,right-left));
      this.limits.setAttribute('d','M'+left+',0V100M'+right+',0V100');
      const count=this.points.filter(p=>p.x>=from&&p.x<=to).length;
      this.readout.textContent=to>from?this.format(from)+' → '+this.format(to)+' · '+count+' campioni originali':'Indica un intervallo crescente.';
    }
  }
  window.FitRange=FitRange;
})();
