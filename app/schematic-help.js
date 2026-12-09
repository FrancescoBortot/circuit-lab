/* Local help for the drawing, available in both guided and free workspaces. */
(() => {
 'use strict';
 function open(invoker){
  const existing=document.querySelector('.schematic-help-dialog');if(existing?.open)return;
  const free=Boolean(window.circuitEditor.active),dialog=document.createElement('dialog');dialog.className='workbench-dialog schematic-help-dialog';dialog.setAttribute('aria-labelledby','schematicHelpTitle');
  dialog.innerHTML=`<div class="dialog-heading"><h2 id="schematicHelpTitle">Usare lo schema</h2><button data-close-schema-help autofocus>Chiudi ×</button></div><p>Lo schema mostra i collegamenti elettrici. Spostare un simbolo cambia il disegno, non il circuito.</p><div class="schematic-help-grid"><section><h3>1 · Attiva l’area</h3><p>Fai clic dentro lo schema: il bordo diventa azzurro. Il primo clic attiva l’area; il successivo seleziona un componente. Da tastiera, raggiungi lo schema con Tab e premi Invio.</p></section><section><h3>2 · Zoom e spostamento</h3><p>Con lo schema attivo, usa la rotella o due dita per lo zoom. Trascina lo sfondo per spostare la vista. I pulsanti +, − e Adatta restano disponibili. Esc o un clic fuori disattivano l’area: la rotella torna a scorrere la pagina.</p></section><section><h3>3 · Modifica un valore</h3><p>Clicca un componente o il suo valore e usa il pannello Componenti a destra. Puoi scrivere unità come 10k o 2.2nF. Le modifiche elettriche aggiornano la simulazione; se un campo è errato rimane indicato da correggere.</p></section><section><h3>4 · Leggi i collegamenti</h3><p>IN è il nodo d’ingresso, OUT l’uscita e GND il riferimento a 0 V. Due fili che si incrociano senza giunzione restano separati; il tratto interrotto aiuta a distinguerli. Il terminale + dell’operazionale è non invertente, quello − è invertente.</p></section><section><h3>5 · ${free?'Costruisci il tuo circuito':'Organizza il disegno'}</h3><p>${free?'Aggiungi i componenti dalla colonna sinistra. Con Collega, scegli il primo terminale e poi il secondo; seleziona OUT per indicare dove leggere l’uscita. Sposta o ruota i simboli e usa Annulla per correggere un’operazione.':'Trascina un componente per separare i rami; i fili seguono i terminali. Puoi ruotare resistenze e condensatori. Ripristina disposizione riporta il disegno iniziale senza cambiare i valori dei componenti.'}</p></section><section><h3>6 · Passa al banco e ai risultati</h3><p>In Breadboard trovi lo stesso circuito, la costruzione guidata e lo schema a colori in fondo. Circuito e grafico, Solo circuito e Solo grafico cambiano lo spazio di lavoro. In Simulazione scegli l’analisi. Confronta misure, accanto al nome del circuito, apre i dati del banco.</p></section></div><p class="schematic-help-tip">Nell’Assistente, Previsione e modello mostra i riferimenti teorici e le ipotesi fisiche; Controlla il calcolo confronta due risoluzioni. Le misure del banco restano distinte da entrambi.</p>`;
  dialog.addEventListener('click',event=>{if(event.target.closest('[data-close-schema-help]'))dialog.close();});dialog.addEventListener('close',()=>{dialog.remove();window.StudentDock.returnFocus(invoker);});document.body.append(dialog);dialog.showModal();
 }
 for(const [selector,free] of [['.guided-view-tools',false],['.free-canvas-footer',true]]){
  const host=document.querySelector(selector);if(!host)continue;
  const help=document.createElement('button');help.type='button';help.className='schematic-help-button';
  help.textContent='Guida allo schema';help.setAttribute('aria-haspopup','dialog');help.addEventListener('click',()=>open(help));
  const assistant=free?document.createElement('button'):document.getElementById('guidedStudyLauncher');
  if(free){
   assistant.type='button';assistant.dataset.studyOpen='plan';assistant.textContent='Assistente di laboratorio';
   assistant.setAttribute('aria-haspopup','dialog');assistant.addEventListener('click',()=>window.StudyAssistant.open('plan'));
  }
  const menu=window.StudentUI.actionDisclosure('Guida','Guida del circuito',[assistant,help]);
  menu.classList.add('circuit-guide-menu');
  if(free){host.append(menu);continue;}
  const shortcut=document.getElementById('openMeasureGuide'),probes=document.createElement('button');
  probes.type='button';probes.textContent='Dove mettere i puntali';probes.dataset.probeGuideMenu='';
  probes.setAttribute('aria-controls','measurementGuide');probes.setAttribute('aria-expanded','false');
  probes.addEventListener('click',()=>{menu.open=false;shortcut.click();});
  menu.lastElementChild.prepend(probes);shortcut.before(menu);
 }
 window.SchematicHelp={open};
})();
