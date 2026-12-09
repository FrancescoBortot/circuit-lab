(() => {
 'use strict';
 for(const [selector,free] of [['.guided-toolbar .schematic-tools',false],['.free-tools .free-tool-group:last-child',true]]){
  const host=document.querySelector(selector),button=document.createElement('button');
  button.type='button';button.className='student-center-selection';button.textContent='Centra selezione';
  button.title='Porta al centro il componente selezionato senza cambiare ingrandimento';
  button.addEventListener('click',()=>free?window.circuitEditor.canvas.center(window.circuitEditor.selection?.id):window.GuidedLab.centerSelected());
  const refresh=()=>{button.disabled=free?window.circuitEditor.selection?.kind!=='component':!window.GuidedLab.selectedComponent();};
  document.addEventListener('student-selection-updated',refresh);host.append(button);refresh();
 }
 for(const[id,title]of [['diagramFit','Adatta tutto lo schema'],['freeFit','Adatta tutto lo schema'],['plotFit','Adatta tutta la curva'],['freePlotFit','Adatta tutta la curva']]){const b=document.getElementById(id);if(b){b.title=title;b.setAttribute('aria-label',title);}}
})();
