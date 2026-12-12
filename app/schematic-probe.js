(() => {
  'use strict';
  const F=window.FreeModel,format=window.LabModel.format;
  const direction={
    R:'A → B',C:'A → B',L:'A → B',V:'+ → −',I:'+ → −',U:'uscente dal pin OUT',
    D:'anodo → catodo',Q:'entrante nel collettore',M:'entrante nel drain'
  };
  class SchematicProbe{
    constructor(button,canvas,{document:readDocument,sample,onToggle=()=>{},add}){
      this.button=button;this.canvas=canvas;this.readDocument=readDocument;this.sample=sample;this.onToggle=onToggle;
      this.enabled=false;this.target=null;this.first=null;
      this.panel=document.createElement('div');this.panel.className='schematic-probe-panel';this.panel.hidden=true;
      this.panel.innerHTML='<label>Misura <select aria-label="Tipo di misura virtuale"><option value="voltage">V rispetto a massa</option><option value="difference">ΔV tra due nodi</option><option value="current">I del componente</option></select></label><output></output>';
      this.mode=this.panel.querySelector('select');this.output=this.panel.querySelector('output');
      if(add){
        const append=this.append=document.createElement('button');append.type='button';append.textContent='Aggiungi traccia';append.hidden=true;this.panel.append(append);
        append.addEventListener('click',()=>{if(this.target)add({...this.target});});
      }
      canvas.svg.parentElement.before(this.panel);canvas.probe=this;
      button.addEventListener('click',()=>this.enable(!this.enabled));
      this.mode.addEventListener('change',()=>this.reset());
    }
    reset(){
      this.first=null;this.target=null;this.reader=null;this.readerDoc=null;this.update();this.paint();
    }
    enable(enabled){
      if(this.enabled===enabled)return;
      this.canvas.cancelGesture();
      this.enabled=enabled;this.button.setAttribute('aria-pressed',String(enabled));this.panel.hidden=!enabled;
      this.reset();this.onToggle(enabled);
      if(enabled)this.canvas.interaction?.activate();
    }
    choose(pin,part,wire){
      const doc=this.readDocument();if(!doc)return;
      const link=this.canvas.doc.wires.find(w=>w.id===wire),ref=pin||link?.a;
      let node=[ref,link?.b].find(candidate=>F.validPin(doc,candidate));
      if(!node&&ref&&F.validPin(this.canvas.doc,ref)){
        const topo=F.topology(this.canvas.doc);
        node=Object.keys(topo.nodes).find(candidate=>topo.nodes[candidate]===topo.nodes[ref]&&F.validPin(doc,candidate));
      }
      if(this.mode.value==='current'){
        const component=part||pin?.split(':')[0],device=doc.components.find(c=>c.id===component);
        if(!device||!Object.hasOwn(direction,device.type))return;
        this.target={kind:'current',component};
      }else if(!node)return;
      else if(this.mode.value==='voltage')this.target={kind:'voltage',positive:node,negative:null};
      else if(!this.first){this.target=null;this.first=node;}
      else {this.target={kind:'voltage',positive:this.first,negative:node};this.first=null;}
      this.update();this.paint();
    }
    paint(){
      const pins=new Set([this.first,this.target?.positive,this.target?.negative]);
      for(const pin of this.canvas.svg.querySelectorAll('[data-pin]'))pin.classList.toggle('virtual-probe-selected',this.enabled&&pins.has(pin.dataset.pin));
      for(const part of this.canvas.svg.querySelectorAll('[data-part]'))part.classList.toggle('virtual-probe-selected',this.enabled&&part.dataset.part===this.target?.component);
      this.canvas.svg.classList.toggle('virtual-probe-active',this.enabled);
    }
    update(){
      if(!this.enabled)return;
      const doc=this.readDocument(),t=this.target;
      const valid=t&&doc&&(t.kind==='current'?doc.components.some(c=>c.id===t.component):F.validPin(doc,t.positive)&&(!t.negative||F.validPin(doc,t.negative)));
      if(this.append)this.append.hidden=!valid;
      if(!valid){
        this.reader=null;
        this.output.textContent=this.first?'Rosso su '+this.first+' · scegli il nodo del puntale nero.':
          this.mode.value==='current'?'Scegli un componente.':this.mode.value==='difference'?'Scegli il nodo del puntale rosso.':'Scegli un nodo o un filo.';
        return;
      }
      if(!this.reader||this.readerDoc!==doc||this.readerTarget!==t){
        this.reader=F.traceReader(doc,t);this.readerDoc=doc;this.readerTarget=t;
      }
      const sample=this.sample(),current=t.kind==='current';
      const part=current?doc.components.find(c=>c.id===t.component):null;
      const label=current?'I('+t.component+') · '+direction[part.type]:
        (t.negative?'V('+t.positive+') − V('+t.negative+')':'V('+t.positive+')');
      this.output.textContent=label+' · '+(sample?format(this.reader(sample),current?'A':'V',5):'lettura in attesa di un calcolo valido')+
        (sample?.regions?.[t.component]?' · '+sample.regions[t.component]:'')+
        (Number.isFinite(sample?.x)&&sample.probeTime?' · t = '+format(sample.x,'s',5):'');
    }
  }
  window.SchematicProbe=SchematicProbe;
})();
