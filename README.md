# Circuit Lab

Simula un circuito, segui il montaggio sulla breadboard e confronta le misure di laboratorio con le curve del modello. Circuit Lab riunisce **27 esperienze** delle sei giornate di laboratorio, dell’appendice e delle lezioni extra. Puoi anche costruire un circuito da zero.

**[Apri Circuit Lab](https://francescobortot.github.io/circuit-lab/)** · [Scarica lo ZIP offline](https://francescobortot.github.io/circuit-lab/Circuit-Lab-offline.zip) · [Guida rapida](docs/USO_RAPIDO.md) · [Esempi CSV e JSON](app/esempi/)

Basta un browser aggiornato con JavaScript attivo. I calcoli e le misure restano sul dispositivo. Per lavorare **offline**, estrai lo ZIP e apri `Circuit Lab.html`. Il quaderno Excel è disponibile anche offline. Per generare la relazione PDF dal menu del quaderno serve il sito online.

## Inizia da qui

Apri **Esperienze** e seleziona un circuito dal catalogo. Vicino al titolo trovi **Scegli una prova** o il nome della prova attiva. Puoi cambiarla anche da **Prova attiva** nel pannello dei parametri. La dicitura *personalizzata* indica che hai modificato i parametri o l’analisi rispetto alla configurazione scelta.

| Cosa vuoi fare | Dove andare |
| --- | --- |
| Seguire la prova passo per passo | Nella vista **Circuito** o **Entrambi**, apri **Guida → Assistente di laboratorio**. |
| Vedere subito l’effetto di una modifica | Scegli **Entrambi** e cambia un valore in **Componenti** o **Segnali**. Usa **Fissa REF** per tenere visibile la curva di partenza. |
| Leggere le curve | In **Transitorio**, cerca in legenda il canale della traccia. **CH1** usa la scala a sinistra e **CH2** quella a destra. Tocca la curva per leggere tempo e valori. In **Impostazioni grafico** regoli le scale. Con **Punti notevoli** mostri o nascondi i riferimenti. |
| Dare più spazio al circuito o alla curva | Scegli **Circuito** o **Grafico**. In **Entrambi** puoi trascinare il divisore. Il browser ricorda la vista scelta separatamente per schermi piccoli e grandi. |
| Configurare il banco | In **Strumenti → Generatore e sonde**, scegli il montaggio reale per includere generatore, cavi e oscilloscopio. |
| Ritrovare un comando | Premi **Ctrl + K** o **⌘ + K** e cerca, per esempio, «Bode» o «puntali». |

## Dal banco al quaderno

L’**Assistente di laboratorio** mostra quali sezioni contengono già letture ed evidenzia il prossimo passo suggerito. Puoi aprire direttamente la sezione che ti interessa o seguire le cinque fasi.

1. **Prepara** — Scegli la prova e controlla il segnale di ingresso. In **Previsione e modello** puoi stimare l’effetto di una variazione senza modificare il circuito.
2. **Monta** — In **Breadboard** premi **Inizia montaggio**. Per annotare le verifiche apri **Guida → Lista di controllo**. La simulazione usa lo schema attivo.
3. **Misura** — Apri **Registra misure**, scegli la prova e compila le letture disponibili. Per vedere i collegamenti premi **Come si misura?** (**Guida** su schermi piccoli). Sul telefono, **Strumento e scala** apre i dettagli della singola lettura.
4. **Confronta** — Per le letture già registrate, premi **Apri in Analisi dati**. Se parti da un CSV, apri **Confronta misure → Importa**, carica il file e scegli **Verifica colonne**. Controlla le unità e premi **Salva e confronta**.
5. **Esporta** — Apri **File → Scarica quaderno** e scegli l’esperienza o, per le sei giornate, l’intera giornata. Per il PDF puoi impostare titolo, data e stile dei grafici.

### Una misura, più simulazioni

Quando registri la misura di un componente collegato al modello, la simulazione si aggiorna automaticamente. Se poi cambi il valore in **Componenti** o sulla breadboard, **la lettura del banco rimane nel quaderno**.

Per esempio, nel circuito RC inserisci **176,74 kΩ** in **Registra misure** e prova **220 kΩ** in **Componenti**. La curva usa 220 kΩ e il quaderno conserva 176,74 kΩ. Finché i due valori differiscono, accanto al campo trovi la misura originale e **↩ Ripristina valore misurato**. Per correggere la lettura del banco, torna in **Registra misure**.

Se usi **Dove mettere i puntali**, premi **Registra lettura** per compilare il campo associato senza dover inserire due volte il valore. Quando manca un campo dedicato, **Aggiungi alle note** conserva l’annotazione.

### Incollare da Excel

Copia una serie con intestazioni e unità e incollala nella prima cella della sezione corrispondente. Nell’anteprima verifica le colonne, le unità di origine e la prima riga convertita. Per esempio, un’uscita di **7,2 mV** deve corrispondere a **0,0072 V**.

- Premi **Conferma e incolla** solo dopo la verifica. Se il programma riconosce la tabella, sostituisce le righe interessate, inclusi i dettagli. **Annulla** lascia intatte le letture.
- Se le intestazioni non vengono riconosciute, verifica la prova selezionata oppure copia solo i valori nell’ordine della tabella.
- Usa **Controllo misure** per individuare letture insolite. Gli avvisi sui limiti della scheda sono separati e i punti fuori specifica restano registrati.

## Prima simulazione · scarica RC

1. Apri **Esperienze → Circuito RC**. In **Prova attiva** seleziona **RC ideale · senza strumenti**, poi riapri il menu e scegli **Solo scarica**.
2. In **Componenti** imposta **R = 10 kΩ** e **C = 100 nF**. La costante di tempo attesa è **τ = R × C = 1 ms**.
3. Nel **Transitorio**, leggi **OUT** a 1 ms. Lo scarto dal valore finale dovrebbe essere circa il **36,8%** dello scarto iniziale.
4. Apri **Misura τ → Simulazione**, seleziona un tratto di scarica e premi **Calcola il fit**. Confronta la stima con 1 ms e osserva i residui.
5. Passa a **Bode**. Al taglio, circa **159 Hz**, dovresti leggere un guadagno di circa **−3 dB** e una fase di **−45°**.

Per provare il fit con dati sintetici, apri **Misura τ → Dati sperimentali → Inserisci o apri dati CSV → Prova un esempio**. Puoi anche scaricare una [scarica RC in CSV](app/esempi/rc-scarica-dimostrativa.csv) o riaprire un [progetto con fit](app/esempi/rc-con-fit-dimostrativo.json).

## Esperienze disponibili

| Giornata | Circuiti e prove | Cosa osservare |
| --- | --- | --- |
| 1 | Circuito RC e amplificatore invertente | Come cambia la scarica con il cavo diretto e con la sonda ×10. |
| 2 | VTC e banda dell’invertente, derivatore, amplificatore delle differenze | Come i guadagni A₁, A₂ e di modo comune entrano nella stima del CMRR. |
| 3 | Preamplificatore di carica, shaper CR–RC e buffer di uscita | La linearità del picco rispetto alla carica iniettata e l’effetto del buffer. |
| 4 | Preamplificatore con shaper, compensazione polo-zero, stadio non invertente e catena completa | L’undershoot prima e dopo la compensazione. |
| 5 | Diodo, raddrizzatori a semionda con e senza filtro RC, punto di lavoro e curve nMOS | Il ripple al variare del carico e l’effetto del voltmetro sul gate. |
| 6 | Amplificatore nMOS invertente, inverter nMOS e CMOS, porte NOR e NAND nMOS | La distorsione dell’amplificatore e i livelli di uscita delle porte. |
| Esperienze extra | NOR e NAND CMOS, raddrizzatore di precisione, ponte a diodi, amplificatore Common Source | Tabelle di verità, tensioni differenziali e guadagno con e senza bypass. |
| Extra-lezioni | Sommatore binario a 1 bit con CD4007UB | Somma e riporto nelle quattro combinazioni di ingresso. |

**Capacità dei cavetti.** Per il preamplificatore e lo shaper, registra la lettura e il fondo separatamente. Se hai già sottratto il fondo, disattiva **Sottrai il fondo dei cavetti** per evitare una seconda correzione.

**Punto Q del MOSFET.** Registra insieme la tensione e la corrente del punto Q. Usa i campi dedicati per la prova con il voltmetro al gate. Nella verifica della giornata 6 il riferimento è il punto Q della giornata 5. Per la curva in ampiezza dell’amplificatore, la prova al banco arriva a **1 Vpp** in ingresso. L’estensione oltre 1 Vpp è riservata alla simulazione.

## Costruire un circuito libero

Apri **Esperienze → Editor libero**. Aggiungi un generatore e i componenti, poi usa **Collega** per unire i terminali. Per creare una diramazione usa lo stesso terminale o una **Giunzione**. Due fili che si incrociano senza giunzione restano separati.

Collega la **massa (GND)** e assegna **OUT** al nodo da osservare. Imposta il segnale, scegli l’analisi in **Simulazione** e premi **Simula**. Per partire da un esempio, scarica il [progetto dell’invertente](app/esempi/invertente-libero.json) e aprilo con **File → Apri un file…**.

## Salvare e riaprire il lavoro

**Prima di cambiare dispositivo o passare dal sito alla versione offline, scarica una copia JSON.** Il recupero automatico dipende dal browser e dalla posizione dell’app. Il sito e il file offline usano memorie separate.

| Obiettivo | Comando |
| --- | --- |
| Conservare circuito, impostazioni, misure e quaderno | **File → Archivio ed esportazioni → Scarica copia JSON**. Nell’editor libero usa **File → Progetto e copie**. |
| Riaprire una prova | **File → Apri un file…** e seleziona il JSON. Se hai uno ZIP di sessione, puoi estrarre il JSON della singola prova. |
| Archiviare una sessione guidata | **File → Archivio ed esportazioni → Scarica ZIP**. L’archivio raccoglie le prove per circuito, con schemi, relazioni e risultati già calcolati. |
| Riaprire l’intera sessione | **File → Versioni e condivisione → Versioni nominate e differenze → Riapri ZIP di sessione**. Circuit Lab importa le prove in una nuova sessione. |
| Condividere solo la configurazione | **File → Versioni e condivisione → Copia link al circuito**. Il link non include le misure o il quaderno. |

## Guide e riferimenti

- [Guida rapida](docs/USO_RAPIDO.md) · [Montaggio sulla breadboard](docs/BREADBOARD.md#come-leggere-la-basetta) · [Gestione delle sessioni](docs/USO_RAPIDO.md#sessioni-e-prove-guidate)
- [Analisi RC e incertezze](docs/ANALISI_RC.md#modelli-e-incertezze) · [Misure in frequenza](docs/ANALISI_FREQUENZA.md)
- [Preamplificatore, shaper e catena completa](docs/GIORNATE_3_4.md) · [Diodi, MOSFET e porte logiche](docs/GIORNATE_5_6.md)
- [Esempi CSV e progetti JSON](app/esempi/) · [Indice della documentazione](docs/)

Le schede e le slide del corso sono distribuite separatamente.

<details>
<summary>Sviluppo e verifiche</summary>

Per provare i sorgenti dalla radice del repository, avvia un server locale e apri [Circuit Lab in locale](http://127.0.0.1:8765/).

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory app
```

Per includere il compilatore PDF nella versione locale, genera il sito con `python3 app/scripts/build-site.py` e avvia il server con `--directory _site` al posto di `--directory app`. La compilazione del PDF richiede una connessione. Per l’uso offline puoi aprire direttamente `app/dist/Circuit Lab.html`.

I controlli di pubblicazione verificano i modelli con soluzioni analitiche e ngspice 47, i flussi dell’interfaccia e il contenuto della distribuzione.

[Motore numerico](docs/FASE_2_MOTORE.md) · [Istruzioni per contribuire](AGENTS.md) · [Procedura di pubblicazione](.github/workflows/pages.yml)

</details>

Circuit Lab è distribuito con [licenza MIT](LICENSE). Per [segnalare un problema](https://github.com/FrancescoBortot/circuit-lab/issues), indica il circuito, i passaggi da ripetere e il risultato ottenuto.
