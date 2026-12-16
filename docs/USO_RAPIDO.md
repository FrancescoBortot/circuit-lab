# Circuit Lab · guida rapida

Apri [Circuit Lab online](https://francescobortot.github.io/circuit-lab/), oppure estrai lo ZIP offline e apri `Circuit Lab.html` nel browser. Se hai scaricato i sorgenti, usa `app/dist/Circuit Lab.html`. Il file HTML include codice, stili e worker. Slide e schede di laboratorio non fanno parte del pacchetto. Non richiede account, installazione o Internet. I calcoli non inviano dati.

1. **Esperienze guidate**: scegli un circuito dalle sei giornate e modifica componenti e strumenti dal pannello a destra. Per diodi e MOSFET consulta la [guida alle giornate 5 e 6](GIORNATE_5_6.md).
2. **Circuito da zero**: “Nuovo circuito”, aggiungi componenti, collega i terminali, massa e OUT. Rotella/pulsanti per zoom, trascina lo sfondo per spostarti. Gli incroci fra fili non creano connessioni.
3. **Simulazione**: Transitorio, Bode, Punto DC o Scansione DC. Le impostazioni si modificano nella scheda Simulazione; le sorgenti hanno polarizzazione DC separata dal segnale nel tempo.
4. **Analisi**: sonde, cursori A/B, correnti, potenze ed energie. I pannelli RC e Operazionali importano dati sperimentali e mostrano fit/residui con ipotesi esplicite.
5. **Quaderno**: Progetto e copie → Dati, incertezze, relazione e archivio. Modifica i punti in tabella, salva, poi calcola il bilancio. Correzioni e contributi comuni rimangono distinti dai fit precedenti.
6. **Variazioni**: Progetto e copie → Scansioni e tolleranze. Scegli parametro/misura/distribuzione/seme; controlla anche le prove non riuscite. I risultati descrivono dispersione dei componenti, non incertezza sperimentale.
7. **Conserva il lavoro**: scarica JSON o ZIP. La memoria del browser dipende dalla posizione dell’app e può essere cancellata. La relazione HTML si stampa anche come PDF; schema e grafici sono esportabili in SVG.

Gli esempi si trovano in “Parti da un esempio”. Diodi/BJT/MOS hanno modelli didattici a 27 °C con parametri e limiti visibili, non sono chip commerciali certificati.

## Dal banco al quaderno

Da **Guida → Assistente di laboratorio** puoi seguire la prova, aprire una raccolta ancora vuota o riprendere le misure parziali. **Registra misure** aggiorna i componenti collegati. Se cambi poi il valore simulato in Componenti o sulla breadboard, la lettura del banco rimane nel quaderno. **Ripristina valore misurato** riallinea il modello.

Per le capacità del preamplificatore e dello shaper, disattiva **Sottrai il fondo dei cavetti** se hai già corretto la lettura. Per il MOSFET registra separatamente il punto Q e la prova con voltmetro al gate. I punti fuori dai limiti della scheda restano nel quaderno.

Incolla da Excel dalla prima cella includendo intestazioni e unità. Controlla la prima riga convertita e conferma. Una tabella riconosciuta sostituisce le righe interessate, inclusi i dettagli. Il JSON conserva anche l’ultimo blocco incollato per sezione. **File → Scarica quaderno** permette di scegliere esperienza o giornata.

## Interfaccia per lo studio

Apri **Esperienze** per scegliere il circuito. Scegli **Circuito**, **Entrambi** oppure **Grafico**. Nel circuito puoi passare da **Schema** a **Breadboard**. Cambia analisi o premi **Ricalcola** sopra il grafico. La scheda dell’esperienza indica obiettivo, parametro da variare e grandezze da tenere fisse. Scegli una voce in **Prova attiva** per applicarla al circuito.

La lente nella barra superiore apre **Ricerca rapida**. Puoi usare anche **Ctrl/⌘ K**, digitare il nome di un’esperienza o di un comando e premere **Invio**. Sul grafico trovi cursori, zoom e **Scarica**. **Impostazioni grafico** apre scale e tracce sopra l’area di lavoro senza ridimensionare il grafico. Le scale valide si applicano mentre le modifichi. Da lì puoi anche aprire i parametri dell’intervallo e della risoluzione. Sotto il grafico, **Misure del grafico** mostra le letture dell’intera curva calcolata. Nel transitorio, apri **Evoluzione temporale** per scorrere con il cursore nell’intervallo visibile o riprodurlo a passi o in modo continuo.

Nel pannello destro i valori dei componenti, i segnali e le impostazioni dell’analisi sono modificabili. **Parametri stimati** mostra i risultati della simulazione e **Riferimenti del modello** raccoglie i valori nominali. Per importare dati sperimentali usa **Confronta misure** accanto al nome del circuito.

Da **Analisi → Confronto A/B tra simulazioni** puoi conservare una curva A e confrontarla con la simulazione corrente B. La vista **Affiancate** usa assi, zoom e cursori sincronizzati. Il confronto richiede stessa analisi, unità e scale compatibili.

- **Componenti e banco:** seleziona un componente e usa **Trova nello schema** o **Trova nella breadboard**. La costruzione guidata mostra azione, punti precisi, motivo fisico e controllo. Le inquadrature e gli zoom restano indipendenti. Le impostazioni avanzate si possono aprire insieme senza perdere i controlli esistenti.
- **Valori:** puoi scrivere `22k`, `2,2 nF` o `1e-3 s` nel campo della grandezza corrispondente. Controlla l’interpretazione mostrata; **Annulla questa modifica** ripristina il valore del componente originale anche dopo averne selezionato un altro; aprire un altro progetto rende conclusa quella modifica. V e Vpp indicano grandezze diverse. Le frecce della tastiera aumentano o diminuiscono il valore visualizzato; Maiusc modifica di dieci unità.
- **Risultati:** le letture principali portano al campione esatto sul grafico. L’etichetta distingue calcolo in corso, risultato attuale, valori da correggere e risultato da aggiornare. L’ultimo risultato storico conserva i propri parametri e si apre separatamente.
- **Misure:** **Analisi** raccoglie la posizione dei puntali, i dati, il quaderno, le analisi quantitative e i confronti. Apri **Strumenti** per configurare generatore e sonde o avviare scansioni e tolleranze. In **I miei dati ↔ modello attuale** prepara i dati, controlla anteprima e unità, poi salva e confronta. L’anteprima segue i cambi di separatore e intestazione. I suggerimenti sulle colonne si applicano solo premendo il pulsante dedicato; senza intestazioni scegli manualmente le unità. Il confronto diretto non esegue un fit dei componenti.
- **Pannelli:** puoi ridurre gli strumenti di studio e riaprirli dalla barra in basso mantenendo i campi compilati. **Espandi** offre più spazio. Gli errori indicano un’azione per trovare il campo o il collegamento interessato.
- **Quaderno e salvataggi:** **Analisi** contiene il quaderno e il confronto tra curve. **File** raccoglie versioni, recupero, copie JSON ed esportazioni. Nel quaderno annota previsione, osservazione e spiegazione; cattura le letture simulate con i parametri originali. Appunti e dati viaggiano nel JSON. Il recupero nel browser e il download sul disco sono distinti; le versioni nominate si possono confrontare prima di riaprirle.
- **Spazio e leggibilità:** cerca i circuiti per nome o giornata da **Esperienze**. Il catalogo si richiude dopo una scelta o premendo **Esc**. Nell’editor libero il comando **Componenti** apre e chiude la libreria. Il primo Tab offre collegamenti rapidi a circuito, risultati e comandi. L’**Aiuto contestuale** e il contrasto elevato sono in **Strumenti**.

## Sessioni e prove guidate

1. Scrivi il **nome della sessione** nel campo in alto, anche su telefono.
2. Scegli un circuito e una **Prova guidata**. La selezione attiva resta visibile nel pannello di destra anche cambiando scheda. **Personalizzata** indica parametri o analisi diversi dalla selezione iniziale. **Nessuna prova guidata** rimuove l’etichetta senza azzerare il circuito.
3. Le prove vengono conservate nel browser, con l’ultima versione di ciascuna combinazione sessione/circuito/prova. Da **File → Archivio ed esportazioni → Prove salvate** puoi riaprirle. Per tenere versioni della stessa prova in sessioni distinte usa **Altre sessioni e nuova sessione → Inizia**. La nuova sessione parte dai parametri correnti e conserva le sessioni precedenti.
4. Da **File → Salva sessione** scarichi lo ZIP completo. Contiene una cartella della sessione, identificata anche da un codice breve, e sottocartelle dei circuiti. Ogni nome include **sessione + circuito + prova**. JSON, schema SVG e relazione HTML sono sempre inclusi. CSV e grafici corrispondono alle analisi già calcolate con quei parametri. Una modifica elettrica esclude i risultati precedenti finché non sono ricalcolati.
5. Nei browser compatibili, **Scegli cartella…** collega una destinazione locale: poi **Salva sessione** crea le cartelle e scrive i file. La scelta non esporta nulla finché non premi Salva. Il collegamento vale per l’apertura corrente dell’app. Negli altri browser estrai lo ZIP per ottenere la stessa struttura. Rinominare la sessione genera un nuovo percorso; i vecchi file non vengono cancellati.

Per riaprire una prova da file, estrai lo ZIP e scegli il suo **JSON** da **File → Apri un file…**. Il manifesto `sessione.json` elenca le prove. Per riaprire l’intero ZIP, passa da **File → Versioni e condivisione → Versioni nominate e differenze** e scegli **Riapri ZIP di sessione**. L’app crea una nuova copia e ricalcola le analisi. Nell’editor libero puoi salvare da **File → Progetto e copie**.

Il titolo del circuito e la giornata sono sopra lo schema. La prova attiva è nel pannello di destra. Trascina il divisore tra schema e grafico per regolarne l’altezza.

Per togliere l’evidenziazione di un componente, **clicca sullo sfondo dello schema oppure premi Esc**. Vale anche per l’editor libero, dove Esc interrompe anche un collegamento iniziato. Deselezionare conserva i valori validi modificati; interrompere un trascinamento ripristina la posizione precedente. Nell’editor libero un valore non valido resta da correggere prima di chiudere la sua modifica, così non viene perso.

## A cosa serve Analisi

Nelle esperienze guidate apri **Analisi → Che cosa vuoi studiare?**. La scelta aggiorna il grafico e mostra soltanto i relativi controlli:

- **Tempo · Transitorio:** forme d’onda e carica/scarica RC. **Tempo visualizzato** stabilisce la finestra del grafico; disattiva **Durata automatica** per impostarla. I punti minimi sono in **Risoluzione del grafico**.
- **Frequenza · Bode:** guadagno e fase al variare della frequenza, per filtri e banda passante. Scegli frequenza minima e massima; il menu sopra il grafico passa tra modulo in dB e fase in gradi. Il rapporto RC è Vout/V₁, dopo la resistenza del generatore.
- **Ampiezza · VTC**, per gli amplificatori: uscita in Vpp al variare dell’ampiezza sinusoidale d’ingresso, a frequenza fissa. Utile per linearità e saturazione. Offset e frequenza si impostano nella stessa sezione; numero di ampiezze e metodo di calcolo sono in **Risoluzione e calcolo**.

**Come leggere il grafico** spiega assi, curve e riferimento. Nell’amplificatore delle differenze puoi scegliere quale ingresso confrontare con OUT per Bode e VTC; gli ingressi del Transitorio si impostano in **Segnali**. Anche le schede sopra il grafico cambiano analisi e restano sincronizzate con il selettore.

Accanto al nome del circuito, **Confronta misure** apre il confronto diretto con il modello. Nel menu **Analisi → Analisi operazionali da CSV** trovi uno strumento dedicato alle misure di ampiezza a frequenza fissa, alla banda e alla fase, e al CMRR. Scegli la misura e segui le istruzioni nel pannello, oppure carica l’esempio sintetico. Per stimare il taglio dai dati in frequenza inserisci il riferimento G₀. Per il CMRR servono letture differenziali e di modo comune alla stessa frequenza e allo stesso punto di lavoro.

Negli schemi guidati delle giornate 5 e 6, generatori, diodi, transistor e carichi seguono la disposizione delle schede quando è disponibile. **Modello completo** mostra anche i componenti equivalenti degli strumenti e i rami interni del simulatore, se presenti. La vista scelta agisce solo sul disegno.

Usa **Scarica schema** sotto il disegno per salvare un PNG del circuito intero. Il comando è disponibile nelle esperienze guidate e nell’editor libero.

Apri **Prova attiva** nel pannello a destra. Se il pannello è chiuso, usa **Parametri**. Per la caratteristica I–V del diodo, le quattro resistenze di serie sono già visibili nello stesso punto. La scelta applica subito i parametri e aggiorna la prova attiva.

## Dare spazio al circuito o al grafico

Sopra l’area centrale, **Circuito e grafico**, **Solo circuito** e **Solo grafico** cambiano la visualizzazione nelle esperienze guidate e nell’editor libero. I pulsanti restano disponibili per riaprire il riquadro nascosto. Con entrambi aperti, il circuito mantiene un’altezza leggibile e l’area centrale scorre; il separatore consente di variare l’altezza dello schema. **Nascondi circuito** e **Nascondi grafico** aprono direttamente la vista complementare. I passaggi **1 · Costruisci** e **2 · Simula** scelgono rispettivamente circuito e grafico.

Le etichette di componenti, valori, nodi e sonde vengono distanziate automaticamente dai simboli, dai collegamenti e dalle altre etichette. Nome e valore restano insieme e cliccabili. Lo stesso controllo si applica agli esempi, ai componenti aggiunti e agli schemi con strumenti reali. **Centra schema** include gli ingombri dei testi; le linee sottili tratteggiate collegano eventuali etichette allontanate dal componente e non sono collegamenti elettrici. Gli schemi molto densi richiedono comunque lo zoom per leggere i dettagli.

### Attivare e usare lo schema

Fai clic dentro lo schema per attivarlo: il bordo diventa azzurro e il primo clic non sposta componenti. Poi puoi selezionare, trascinare o usare la rotella per lo zoom. Esc o un clic fuori disattivano l’area; da inattiva, la rotella lascia scorrere la pagina. Da tastiera usa Tab e Invio per attivare, Esc per uscire. I pulsanti di zoom e Adatta restano disponibili. **Guida allo schema**, sotto al disegno, spiega questi gesti, i nodi e le operazioni dell’editor direttamente nell’app, anche offline.

### Montare sulla breadboard

**Prova da caricare** applica la configurazione scelta e mostra la prova attiva. Con **Cavi** puoi vedere il **Segnale**, l’**Alimentazione** o **Tutti** i cavi. Seleziona un cavo o un terminale e premi **Solo selezione** per seguire quel collegamento. **Vista** raccoglie contatti interni, numeri dei pin e visibilità dello schema. Il selettore degli strumenti dichiara il carico ideale, dei cavi diretti o delle sonde ×10.

In **Inizia montaggio** ogni Avanti mostra un pezzo o un collegamento alla volta, con una breve spiegazione. I punti precisi sono evidenziati nel disegno; il testo evita elenchi ripetuti di coordinate. L’avanzamento non richiede spunte obbligatorie. **Esci dalla guida** riporta alla vista completa della basetta. **Riprendi dal passo N** riapre la guida nel punto salvato. **Come leggere la breadboard** include esempi interattivi sui fori collegati, barre e canale centrale, pinout TL082, distinzione GND/V−, uso degli strumenti e controlli pratici. Su schermi larghi premi **Affianca schema e basetta** nella barra sopra il montaggio. La basetta è a sinistra, lo schema al centro e i dettagli della selezione a destra. Seleziona un pin nello schema o un foro collegato nella basetta per evidenziarne il corrispondente. Nel pannello **Componenti e collegamenti**, scegli un terminale e apri **Segui fino a…** per vedere la destinazione. Le lettere **A** e **B** identificano le estremità nei due disegni. In questa vista, seguire un collegamento attiva **Solo selezione**. Premi **Primo piano** per ingrandire la basetta. Nella vista in colonna lo schema è sotto il montaggio. Per tornare alle analisi usa la vista Schema o i passaggi principali.

## Leggere le curve con calma

Nel **Transitorio**, cerca il canale in legenda e leggi l’unità sopra la scala corrispondente. **CH1** usa la scala di sinistra, **CH2** quella di destra. Per esempio, nell’amplificatore invertente l’ingresso può essere in **mV** e l’uscita in **V**. Quando le tracce identificano punti di misura o canali fisici, **SX** e **DX** indicano il lato del grafico indipendentemente dal collegamento sul banco.

Tocca un punto del grafico oppure premi **Invio** e sposta il cursore con le frecce. Leggi il tempo in basso e, per ogni scala con una sola traccia visibile, il valore sul lato della curva. Con più tracce sulla stessa scala trovi i valori sotto il grafico. Passa sulla legenda con il mouse o raggiungila con **Tab** per evidenziare una curva. Premi il suo nome per nasconderla o mostrarla.

Per confrontare le ampiezze sulla stessa scala, apri **Impostazioni grafico → Assi delle tracce** e disattiva **Scale Y separate**. Riattiva l’opzione per assegnare ciascuna traccia a un asse. **Auto** ripristina le scale e le assegnazioni iniziali.

In **Bode**, **Modulo e fase** mostra due pannelli con frequenze, zoom e cursori condivisi. Nella **Catena completa**, puoi aggiungere PRE e SHAPER allo stesso riferimento AC di OUT. Con **Punti notevoli** puoi mostrare o nascondere le etichette numeriche sopra la curva, tra cui τ e il taglio del circuito RC, il punto di lavoro del MOS e gli estremi degli impulsi rispetto alla baseline. Seleziona un indicatore circolare per portare il cursore al campione più vicino e fissare l’etichetta nell’esportazione SVG o PNG.

Nel **Transitorio guidato**, attiva **Due cursori** e apri **Misure tra A e B**. Scegli la traccia per leggere media, RMS, picco-picco e integrale. Se è disponibile una baseline dell’uscita, puoi riferirvi l’area. **Sonda virtuale** nell’editor libero e negli schemi guidati del derivatore, del ponte e del Common Source legge il punto o il ramo selezionato al cursore.

In **Giornata 5 → nMOS · punto di lavoro e curve**, apri **Famiglia di curve nMOS** dalla caratteristica di drain. Per aggiungere la retta e il punto Q della polarizzazione selezionata, indica anche alimentazione e resistenza di carico. In shaper compensato e raddrizzatore con filtro, **Confronta valori…** apre le curve sovrapposte per una lista di valori nominali.

La legenda distingue **Ingresso · V₁** (tratteggio) e **Uscita · OUT** (linea continua); i campioni di linea hanno gli stessi colori e tratteggi del grafico. Un clic nasconde o mostra la curva; il nome barrato indica una curva nascosta. Deve restarne visibile almeno una. Nell’editor libero le etichette principali sono **Ingresso · IN** e **Uscita · OUT**.

Nel **Transitorio guidato**, apri **Misure e controlli del grafico** per trovare il selettore **Lettura**, che offre **A passi** e **Continua**. A passi sposta il cursore dell’1% dell’intervallo visibile e mantiene i numeri fermi per il tempo scelto (0,25–2 s). Continua sposta il cursore senza scatti, con velocità regolabile: **1% in** indica quanto impiega a percorrere l’1% del tratto visibile. Le letture numeriche si aggiornano fino a cinque volte al secondo. **Pausa** ferma il cursore e mostra subito i valori dell’istante esatto selezionato. **← Passo**, **Passo →**, **Inizio** e il cursore manuale restano disponibili in entrambe le modalità. Un clic sul grafico riprende il posizionamento libero. Il tempo fisico e i campioni calcolati non cambiano; zoom, cambio analisi e scheda nascosta fermano la riproduzione.

## Percorso consigliato per studiare

L’**Assistente di laboratorio** si apre dal pulsante sopra lo schema. Puoi ridurlo per vedere il circuito.

- **Prepara la prova** collega obiettivo, parametro da variare e condizioni da mantenere. Puoi aprire il componente indicato, esaminare una prova pronta con anteprima, passare al grafico, confrontare misure e annotare nel quaderno.
- **Previsione e modello** calcola riferimenti ideali usando i valori attuali: per esempio τ e taglio RC, guadagno e baseline del non invertente, oppure tempi dello shaping. Scegli un parametro e un’ipotesi (doppio, metà o ±1%): la tabella confronta le previsioni **senza modificare il circuito**. Le ipotesi ideali, gli effetti inclusi nel modello e le possibili differenze al banco rimangono distinti. Per reti libere non riconosciute non viene inventata una formula: è disponibile lo studio Parametri e tolleranze. I parametri tipici TL082 si esaminano in un’anteprima prima di applicarli; restano un profilo parziale, non un macromodello del costruttore.
- **Controlla il calcolo** confronta due risoluzioni: mostra valori prima/dopo, scarto assoluto e relativo, campioni e significato dei risultati. Conserva metodo, residui interni e avvisi. Una modifica elettrica o dell’analisi rende il confronto precedente superato; spostare i simboli non lo invalida. È disponibile su Transitorio e Bode guidati e sul Transitorio libero; il risultato non è un’incertezza sperimentale né una validazione del componente reale.


Apri un’esperienza guidata o un esempio, fai una prima simulazione e modifica un solo componente alla volta. Prima prevedi il cambiamento, poi confronta le curve e misura con i cursori. Conserva circuito e impostazioni nel JSON.

Nel raddrizzatore con filtro RC: scegli **Transitorio**, IN sul positivo di V1 e OUT sul nodo comune a catodo di D1, R1 e C1. A 50 Hz un periodo dura 20 ms: 80 ms mostrano quattro periodi. Premi **Simula**; confronta la sinusoide IN con OUT e osserva la scarica tra due picchi. Prova poi un altro valore di C1, mantenendo gli altri parametri.

Il pannello **Simulazione** mostra prima i segnali e l’intervallo di osservazione. Le sezioni apribili distinguono:

- **Precisione del calcolo:** punti, metodo e confronto numerico su una griglia più fitta.
- **Confronti e dati sperimentali:** variazioni dei componenti, Monte Carlo delle tolleranze, misure e relazione.
- **Nomi dei nodi:** etichette personali; non creano collegamenti elettrici.
- **Modelli e limiti:** ipotesi fisiche adottate.
- **Energia e riferimenti teorici:** bilancio energetico e grandezze derivate, quando disponibili.

“Aggiorna da solo” ricalcola dopo le modifiche. “Dati parziali · dettagli” spiega eventuali campioni di corrente non disponibili; gli errori che impediscono il calcolo restano visibili. La guida in basso spiega anche i quattro tipi di analisi.

## Dalla RC alla relazione

### Confrontare i propri dati con qualsiasi esperienza

1. Apri **I miei dati ↔ modello**, nella barra principale o in Breadboard. Importa un CSV o incolla la tabella; seleziona tipo di prova, separatore, decimali, colonne e unità. La colonna delle incertezze standard è facoltativa; per Bode puoi indicare anche la fase in gradi.
2. Annota le condizioni della misura e premi **Controlla e salva i miei dati**. Testo originale, unità e tabella normalizzata rimangono nel JSON del progetto. Le righe devono essere ordinate per X: non vengono riordinate silenziosamente.
3. Premi **Confronta col modello attuale**. Trovi misure e previsione, grafico dei residui, RMS e scarto massimo. Non vengono adattati parametri, traslati tempi o estrapolati punti fuori intervallo. Il chi-quadro è mostrato solo con incertezze standard positive e indipendenza esplicitamente dichiarata.
4. Esporta **CSV confronto**, **CSV originale** o **Relazione HTML** con dati e parametri usati. Dopo una modifica elettrica ricalcola; l’originale resta conservato. Il salvataggio del progetto conserva i dati, non un risultato superato.

**CSV Tektronix del laboratorio:** puoi aprire direttamente i file `F0000CH1.CSV` / `F0000CH2.CSV` nel formato a 6 colonne del TBS1102B-EDU: metadati nelle prime due colonne, tempo in secondi nella quarta e tensione in volt nella quinta. L’importatore riconosce il formato anche quando incolli il testo, imposta il confronto Transitorio e mostra modello, canale, numero di campioni, intervallo di campionamento e attenuazione della sonda. Controlla l’anteprima prima di salvare. Tutte le righe contengono campioni, comprese quelle con metadati; non vengono scartate. Lo stesso riconoscimento è disponibile nei dati sperimentali di **Misura τ**.

Importa ogni canale separatamente: CH1/CH2 non stabiliscono quale sia l’uscita del circuito. Per il confronto scegli il file misurato su OUT rispetto a GND. I valori esportati sono già calibrati: attenuazione, scala e offset non vengono applicati una seconda volta. I tempi negativi rispetto al trigger rimangono nel progetto; i campioni fuori dal dominio del modello vengono segnalati, senza traslazioni automatiche. Non vengono ricavati automaticamente guadagno, fase, Vpp o incertezze da una singola traccia. Il CSV originale (inclusi metadati e terminatori di riga del file aperto) resta nel JSON ed è scaricabile da **CSV originale**. Formati Tektronix diversi da questo richiedono un importatore specifico; non vengono interpretati per tentativi.

Sono disponibili transitorio, Bode, linearità in carica dei preamplificatori e VTC delle esperienze guidate; la scansione DC usa l’editor libero. VTC confronta ampiezze picco-picco alla frequenza impostata, la carica confronta il picco rispetto alla baseline. Verifica che strumenti, segnali e riferimento coincidano con quelli della misura. Per studiare la dispersione dei componenti usa **Parametri e tolleranze**; per carico delle sonde e generatore usa **Montaggio**. Questi effetti sono distinti dall’errore numerico e dall’incertezza della misura.

### Fit e bilancio specifici della RC

1. Scegli RC nelle esperienze guidate oppure nell’editor libero. Seleziona R o C e apri la spiegazione per prevedere come cambierà la risposta. La formula R·C viene distinta dagli effetti degli strumenti.
2. Premi **Misura τ**. Scegli **Simulazione** oppure **Dati sperimentali**; gli esempi sintetici sono identificati come tali. Seleziona un tratto di sola carica o scarica. Con i dati sperimentali puoi trascinare le due maniglie nell’anteprima dell’intervallo: al rilascio si aggiornano fit e residui. Le maniglie sono disponibili anche nel confronto sperimentale della caratteristica del diodo.
3. Controlla τ, residui e ipotesi. Un errore o una modifica delle impostazioni disabilita la prosecuzione fino al ricalcolo.
4. Con dati importati, **Bilancio e relazione →** apre il quaderno sulla stessa tabella RC. Dichiara i contributi disponibili e calcola il bilancio. Con campioni simulati, **Relazione →** porta direttamente ai file senza assegnare incertezze sperimentali al fit.
5. In **Relazione e file**, apri l’anteprima e poi scarica HTML o ZIP. Il documento include curva RC, fit, residui e parametri; il pacchetto contiene anche `rc-misure.csv` e `rc-dati-residui.csv`. **Torna al fit RC** rilegge lo studio salvato e ricalcola, così le modifiche alla tabella vengono recepite.

Le incertezze del fit con tempi assunti esatti e il bilancio con contributi aggiuntivi sono risultati distinti. Il report ricalcola il fit dai dati e dalle impostazioni salvate; una curva simulata richiede un contesto elettrico attuale. Se manca, invita a riaprire Misura τ anziché allegare risultati superati. Lo scambio SPICE è raccolto in una sezione avanzata chiusa.

Esempio completo con dati sintetici: dalla radice del repository esegui `node app/scripts/check-rc-workflow.cjs`. Il comando genera in locale `app/benchmark/rc-workflow/relazione.html` e `laboratorio.zip`; questi risultati non sono inclusi nel download del codice. La verifica del contenuto dei file è distinta dal collaudo del loro download nel browser nativo.

I test automatici e i rapporti dei confronti numerici sono inclusi nel repository. Per i comandi e i limiti generali leggi il [README](../README.md). Prova apertura, simulazione, download e riapertura del progetto nel tuo browser prima di affidarti alla memoria automatica.

## Montaggio reale e schema LaTeX

Nel pannello **Modifica**, la riga **Montaggio** apre **Ideale / Reale**. Vale sia per le esperienze guidate sia per l’editor libero.

1. Scegli **Reale** e indica quali generatori hanno R in serie.
2. Per ciascun canale scegli il nodo, il collegamento diretto o la sonda ×10, e l’accoppiamento DC/AC. Disattiva i canali non collegati.
3. Apri **Valori degli strumenti e dei collegamenti** per modificare le specifiche. I valori iniziali sono R_G = 50 Ω, R_O = 1 MΩ, C_O = 20 pF, C_AC = 20 nF, R_E = 10 MΩ, C_E = 12 pF, cavo = 90 pF/m e R per filo = 0,05 Ω.
4. Premi **Applica al circuito**: gli elementi diventano R e C espliciti, inclusi nel calcolo e nelle esportazioni. Clicca un elemento aggiunto per riconoscerne la funzione. Usa zoom e trascinamento nei montaggi più densi.

Con una sonda ×10, C_E comprende già sonda, cavo e oscilloscopio: la lunghezza del cavo non viene aggiunta di nuovo. In AC la sonda usa un divisore compensato; IN/OUT mostrano la lettura riferita al puntale, mentre tensioni nodali, correnti e potenze restano quelle fisiche. Un canale disattivato lascia una sonda virtuale senza carico. Le masse dei canali sono comuni.

Le capacità degli strumenti partono dalla tensione iniziale nominale del nodo, ripartita sul divisore della sonda; C_AC parte da 0 V. Nell’editor libero puoi modificare questi valori. Riapplicare la configurazione ricrea gli elementi aggiunti e sostituisce le loro eventuali modifiche manuali. Se ne hai cambiato i collegamenti, l’app impedisce una riconfigurazione che perderebbe tali modifiche: usa Annulla o rimuovi prima i nuovi collegamenti.

**τ, frequenze di taglio e CMRR** hanno uno sfondo azzurro. Con gli strumenti reali τ = R·C e il taglio RC sono riferimenti nominali; i tagli ricavati dal Bode sono a −3 dB rispetto al massimo nell’intervallo visualizzato. Il CMRR comprende il montaggio e il carico degli strumenti, allo stesso punto di lavoro DC; non comprende il CMRR intrinseco del chip.

Per il LaTeX apri **File → Archivio ed esportazioni**. **File completo per Overleaf** scarica il codice da copiare interamente in `main.tex`: preambolo e pacchetti sono già inclusi. **Solo blocco CircuitikZ** scarica `\resizebox{\textwidth}{!}{...}` con `\begin{circuitikz}[american,scale=0.8,transform shape]`, da incollare dopo `\begin{document}` nella tua relazione; aggiungi prima `\usepackage[american]{circuitikz}` e `\usepackage{graphicx}` nel preambolo. Puoi anche aprire **Visualizza e copia il codice completo** e premere **Copia per Overleaf**. La tabella è facoltativa nel file completo; negli schemi compatti è a fianco, altrimenti segue lo schema con tre colonne e parametri in linea. Masse, resistenze dei collegamenti e componenti degli strumenti vengono raggruppati soltanto quando hanno specifiche identiche. I valori diversi restano separati. I riquadri rossi delimitano il circuito, quelli grigi l’oscilloscopio e quelli blu sonde/cavi. Le sonde DC equivalenti restano dichiarate come tali. Gli ZIP includono `schema.tex` e `schema-circuitikz.tex`.

Il montaggio reale è un modello concentrato di laboratorio: non include induttanze parassite, rumore o propagazione nei cavi. Tutti i calcoli e la generazione dei file restano sul dispositivo.


## Percorso di laboratorio e confronti

La barra **Analisi**, **Strumenti** e **File** porta ai controlli e alle analisi pertinenti, in entrambi gli ambienti. Le grandezze evidenziate nelle esperienze guidate si possono premere anche da tastiera per leggere formula, ipotesi e riferimenti.

**Confronta curve** conserva A con tutti i campioni e il progetto. Modifica il circuito, ricalcola e premi **Confronta con la curva attuale B**: le curve condividono assi e unità; l’interpolazione riguarda solo il disegno e non estrapola fuori dagli intervalli originali. I parametri di A e B sono consultabili. A resta storica anche dopo modifiche; scarica il suo JSON e riaprilo con **Riapri curva A** per trasferirlo a un altro browser. Per cambiare analisi o unità conserva un riferimento compatibile.

**Versioni** conserva copie nominate del progetto (massimo 24 per browser/origine) e le esporta come JSON. Riaprire una versione conserva prima il progetto corrente. Le copie browser non sostituiscono i file sul disco. **Riapri ZIP di sessione** valida tutte le prove prima dell’importazione e ricrea una nuova sessione; CSV e grafici del pacchetto originale restano nell’archivio sul disco, mentre l’app ricalcola i risultati dai progetti.

Nell’editor libero **Riordina schema** prepara un’anteprima di allineamento e percorsi dei fili. **Applica disposizione** è annullabile con il normale Annulla. Il metodo riduce gli attraversamenti, ma non garantisce una disposizione ottimale di ogni circuito; controlla l’anteprima. I punti elettricamente connessi restano gli stessi.

In **Montaggio** puoi salvare fino a 20 **profili di strumentazione**, con specifiche e modalità dei canali. Caricare un profilo compila i campi senza applicarlo: controlla i punti misurati e premi **Applica al circuito**. I profili appartengono al browser; i valori effettivamente applicati sono conservati nel JSON del circuito.

Nell’esportazione LaTeX scegli dimensioni dei simboli, caratteri, orientamento, riquadri e posizione della tabella. Il file completo include queste scelte; il blocco CircuitikZ conserva dimensioni e riquadri, mentre larghezza e orientamento dipendono dalla relazione che lo ospita.


**Misura segue il contesto attivo:** in RC/Transitorio propone τ e fit; in RC/Bode propone taglio e fase; negli operazionali propone ampiezze/VTC oppure banda/fase. I pannelli RC non vengono proposti sui circuiti con operazionale. Nell’editor libero le sonde richiedono un circuito completo; l’inserimento di dati sperimentali resta distinto. Le letture del cursore sono subito sotto il grafico. La croce in alto nei pannelli rimane visibile anche scorrendo Esporta.

### Dove mettere i puntali

Trovi **Assistente di laboratorio** e **Dove mettere i puntali** accanto a **Schema** e **Breadboard**. Apri **Dove mettere i puntali** per vedere i collegamenti della misura. Scegli la misura e segui i punti numerati. In Breadboard sono indicati i fori della vista di riferimento. Per una corrente continua, il tratteggio segnala il collegamento da interrompere a tensione spenta per inserire l’amperometro in serie.

Per una lettura con il multimetro, immetti valore e unità e scegli **Annota nel quaderno**. Le Note conservano i collegamenti, la prova attiva e gli eventuali riferimenti ai fori. Le misure di resistenza e capacità hanno anche il comando **Usa nel modello**.

### Confronti guidati nelle sei giornate

Apri il confronto nel pannello di destra. La legenda identifica A e B e la riga sopra il grafico indica cosa resta uguale. Quando sono disponibili due letture della stessa prova, scegli la coppia o il grafico dai pulsanti in alto. Il circuito aperto rimane disponibile con i suoi parametri.

In ogni grafico di confronto regola **CH1**, **CH2** e la scala orizzontale per divisione. Nel Bode l’asse X usa decadi e le ordinate dB. Nel confronto del diodo l’asse X usa volt e le correnti sono su scale logaritmiche in decadi. La vista normalizzata usa V/V, mentre il confronto tra frequenze del raddrizzatore usa la frazione del periodo sull’asse X. La curva A parte su CH1 e la curva B su CH2. Per confrontare i livelli bassi degli inverter, attiva **Centra le scale manuali su 0 V** e prova **50 mV/div** su entrambi i canali. **Auto** ripristina le scale e l’intero intervallo.

| Giornata | Esperienza | Confronto |
| --- | --- | --- |
| 1 | Circuito RC | Scarica con cavo diretto e sonda ×10, con tempo a 4 V/e e R·C nominale |
| 2 | Invertente · VTC e banda | Bode ideale e a banda finita, con guadagno a 30 Hz e taglio a −3 dB |
| 3 | Shaper · buffer di uscita | Con e senza buffer, con picco e tempo sul gradino oppure picco della risposta in frequenza |
| 4 | Preamp + shaper o Shaper compensato | Undershoot e scarto dalla baseline a 10 Rsh₂·Csh₂ dall’inizio dell’impulso, prima e dopo l’inserimento di Rpz |
| 5 | Diodo, raddrizzatore con filtro RC, caratterizzazione nMOS | Resistenze di serie, carico e frequenza, oppure effetto del voltmetro su Vɢₛ e Iᴅ |
| 6 | Amplificatore nMOS, inverter e porte NOR/NAND | Ampiezze, livelli DC oppure forme d’onda con cursore comune e tabella di verità |

### Grafico, parametri e misure del banco

Il grafico lascia scorrere la pagina finché non lo attivi con un clic o con Invio. Il bordo evidenziato segnala che rotella e trascinamento agiscono sul grafico; Esc o un clic fuori terminano l’interazione. I pulsanti di zoom restano comandi espliciti disponibili.

**Parametri** apre direttamente il pannello laterale. Nel foglio libero, usa **Componente da modificare** per scegliere un elemento senza cercarlo nello schema.

Accanto ai risultati trovi **Misure del banco ↔ simulazione**: carica i dati o riapri quelli già salvati per il circuito e l’analisi correnti. Il confronto usa questo stesso circuito, con i parametri attuali. **Analisi** raccoglie i confronti, **File** apre versioni ed esportazioni e **Strumenti** contiene le impostazioni del banco e della vista.

### Preamplificatore · 1.3 Verifica della linearità

Nella terza giornata, scegli **1.3 · Verifica della linearità · guida, simulazione e misure** in **Prova attiva** nel pannello di destra o **Prova da caricare** nella Breadboard. Inserisci l’ampiezza di Vin misurata all’ingresso e la frequenza; scegli il duty del tratto **high** oppure la Width del tratto negativo. High 0 V e low negativo: T = (1 − duty_high/100)/f. A 200 Hz, high 99,9% corrisponde a 5 µs. Il duty varia a passi di 0,1%; Width permette durate intermedie, rispettando il minimo imposto dal duty massimo 99,9%.

Il pannello calcola Qin nominale = |Vin|·T/Rin, τ = Rf·Cf, il picco ideale Qin/Cf e la correzione per la scarica durante l’impulso. Usa i componenti misurati del gruppo. La previsione assume massa virtuale ideale; non è una misura della carica né una stima completa dell’incertezza. L’applicazione diretta di Vin al circuito è disponibile con montaggio ideale: con le impedenze strumentali attive la tensione della sorgente e Vin misurata non coincidono.

Per il punto 1.3 prepara 8 o 9 misure tra 2 e 10 µs, senza superare 500 Hz. Per coprire tutti i punti con il generatore usa 500 Hz. **Applica e simula la linearità 1.3** imposta la scansione esistente e conserva i parametri nel JSON del progetto. Il fit visualizzato è sui dati simulati. Il piano CSV contiene T, duty high, Qin e una colonna vuota per Vpre,max misurata rispetto alla baseline, con oscilloscopio in DC.

Dopo aver compilato il CSV, usa **Applica e confronta le mie misure**: nel confronto scegli Qin (colonna 3, pC) e Vpre,max (colonna 4, V). Il confronto non esegue un fit delle misure. Le impostazioni del generatore reale devono essere applicate e verificate al banco; cambiare circuito o componenti richiede di riaprire il pannello per aggiornarne i riferimenti.
