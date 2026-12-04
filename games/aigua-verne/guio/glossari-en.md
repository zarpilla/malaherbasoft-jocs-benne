<!-- Glossari de l'adaptació anglesa («Verne Water», 2026-12-04): noms, frases fixes i jocs de paraules. Mana sobre game/locales/en/. -->
# Aigua Verne → English: binding glossary

Use these spellings exactly, in every file. British English. Object and hotspot names lower case with "the" (the engine
builds sentences with them); room names start with a capital, as in Suma Zero ("The study"). Where a column says
"(user's call)", the choice is provisional and flagged in the report.

## 1. Title, brand, slogans

| Catalan | English | Note |
|---|---|---|
| Aigua Verne (game title, `joc.titol`, brand) | **Verne Water** | Title and product name are the same thing, as in Catalan. |
| Verne S.A. | **Verne Corp.** | Spoken "Verne Corp". Avoid "plc" and "Ltd" (TTS spells them out). Signs in capitals: "VERNE CORP.". |
| «Aigua Verne. Perquè la set no espera.» | **"Verne Water. Because thirst won't wait."** | Fixed. Radio, panels, prologue ad. |
| «Kessel S.A. · Aire Kessel. Perquè respirar no espera.» (post-credits) | **"Kessel Corp. · Kessel Air. Because breathing won't wait."** | Must mirror the Verne slogan word for word. |
| Lema: «L'aigua no s'ha acabat. Està guardada.» | **"The water hasn't run out. It's being kept."** | Prologue. Final card (`final.text`): **"The water never ran out. It was being kept."** |
| AIGUA VESPER (end-game price boards) | **VESPER WATER** | In running text: "Vesper Water". |
| «Banc de Vesper. Ara, més a prop teu.» | **"Bank of Vesper. Now closer to you."** | |

**Theme word: *guardar* = "keep".** Dad keeps everything, Vet keeps everything just in case, the Magnate doesn't sell
the water, he *keeps* it. Use "keep" (not "store", "hoard", "save") wherever the Catalan says *guardar* about this, so
the player hears the echo. "Una gota guardada" = "a drop kept back".

## 2. Characters

| Key | Catalan | English (`*.nom`) | With article (`ui.amb_article.*`) | Why / voice note |
|---|---|---|---|---|
| iri | Iri | **Iri** | Iri | Pilot, 29. Quick, cynical, haggles over everything, prices everything at a glance. Short punchy lines. Her hints: "What I've got / What they want / What's in it for me". |
| vet | Vet | **Vet** | Vet | Engineer, 31. Calm, dry, practical; reads machines. Keeps everything "just in case". Her hints: "Symptom / Cause / Diagnosis / Fault / Spare parts". |
| diu | Diu | **Diu** | Diu | Iri's cat (house precedent, Suma Zero). Only "Mrrau" → **"Mrrow."** Untouchable, outside the economy. |
| capitana | Capitana Or | **Captain Gold** | Captain Gold | *Or* = gold: a broke, indebted captain called Gold. Keeps the irony and sets up "not for all the gold in Vesper". Addressed as **"Captain"**. 60, eye patch, iron humour, gruff, terse; fond of the sisters but would never say so. |
| tomas | Tomàs | **Tomàs** | Tomàs | Keep (as in Suma Zero). New mechanic, 22, nervous, eager, over-explains and corrects himself ("Well, ... I mean ..."). Bad spy. |
| juana | Juana | **Juana** | Juana | Scientist, 45. Asks a lot, remembers answers; dry wit; short declarative sentences. Title on the delivery note: **"Dr Juana"**. |
| bru | Ramon | **Ramon** | Ramon | Foundryman and strike leader, 58. Few words, heavy, trusts nobody; warmth leaks out. |
| rosa | Rosa | **Rosa** | Rosa | Miner on the picket, Tomàs's mum. Blunt, proud, hurt; says less than she feels. |
| nil | Pep | **Pep** | Pep | Gardener, 70. Gentle, whispers to plastic flowers, conspiratorial about his real tomato plant. |
| lia | Lia | **Lia** | Lia | Ramon's daughter, 24, mops empty pools. Wary, curt, tired. |
| verne | Magnat Verne | **The Magnate** | the Magnate | Full name in his description: **Aurelian Verne** (Aurelià; *aurum* = gold, kept). Always "the Magnate" in dialogue and hints; "Mr Verne" when others address him. Soft voice, impeccably polite, never raises his voice, genuinely evil and lucid; says "investment" where he means "thirst". |
| dividend | Dividend | **Dividend** | Dividend | The joke works as is. Only "Guau" → **"Woof."** |
| fidel | Fidel | **Sterling** | Sterling | *Fidel* = faithful (a butler name) + only admits the solvent. "Sterling" = reliable, butler-ish, and money. Robot butler with a bow tie: clipped, courteous, computes worth aloud ("Beep."). |
| holm | Holm | **Holm** | Holm | Bank of Vesper director. Smiles like the Magnate, colder; pedantic, procedural ("Lot under review."). |
| kessel | Kessel | **Kessel** | Kessel | Rival magnate who buys air rights; in descriptions "Mrs Kessel". Bored, superior. |
| quim | Pare (Quim) | **Dad** | Dad | Never "Father". 82, in a care home, by videophone. Rambling, sly, good memory for everything except what you ask. Calls them **"girls"**, and one of them **"love"**. |
| pell | Sra. Pell | **Mrs Pell** | Mrs Pell | Plain English surname already; no joke worth adapting. Voice only, efficient PA. |
| (alias) | Sra. Pruna, Verdant Holdings | **Mrs Prune, Verdant Holdings** | | *Pruna* = plum; a prune is a dried-up plum, and the real Mrs Prune "is genuinely thirsty now". Works better in English. "Senyora Pruna" → "Mrs Prune"; "senyora" alone → "madam". |
| (alias) | senyora Inversora | **Madam Investor** | | Sterling's capitalised form of address. |
| narrator | (narrador) | — | | Neutral, wry, present tense, short. |
| — | l'avi / la mare | **Grandad / Mum** | | Mum's name (keypad decoy) stays **Maria**. |
| — | Titus (the dog) | **Titus** | | Keypad answer: T-I-T-U-S. Don't change (letters are game data). |
| — | la vaca Ramona | **Ramona the cow** | | |
| — | Brau 40 (tractor) | **Taurus 40** | | *Brau* = fighting bull. Brand-like, says "red bull tractor" without Catalan. Always "a Taurus 40, red". |
| — | Sempre Plena / Ja Tornarà (stranded boats) | **Brimful / Back Soon** | | |

Forms of address: senyor/senyora → **Mr / madam** (no full stops: "Mr Verne", "Mrs Pell", "Dr Juana"). Noies → "girls".
Filla → "love". Pilot (as address) → "pilot". Enginyera → "engineer".

## 3. Places and named things

| Catalan | English | Note |
|---|---|---|
| el sistema de Vesper, Vesper | **the Vesper system, Vesper** | |
| Terra-2, Aqua, Ferrum, Verdant | **Terra-2, Aqua, Ferrum, Verdant** | Unchanged. "Terra-2" spoken "Terra Two". Lock labels stay **T2, AQUA, FERRUM** (game data). |
| la Cantimplora | **the Canteen** | A water canteen: an old tanker named after a water bottle. "The Canteen coughs, shudders, takes off..." (Alternative "the Flask": user's call.) |
| la Mosca | **the Fly** | Vet's drone made from a vacuum cleaner. Capitalised as a name; "the Fly" with article. Imperative to it: "Fly: take it to the other one." |
| les Canonades / la Canonada (de Terra-2…) | **the Pipelines / the Pipeline** (the Terra-2 Pipeline…) | The three white columns to orbit. Capital P. Not to be confused with **the pipes** (plumbing in the palace). |
| els dipòsits orbitals / el dipòsit de Terra-2 | **the orbital tanks / the Terra-2 tank** | Water frozen to ice. The ship's nine tanks: "nine empty tanks". |
| les vàlvules d'emergència | **the emergency valves** | |
| el palau orbital | **the orbital palace** / "the palace" | |
| la residència d'estiu (Verdant) | **the summer residence** | The Magnate's. |
| la residència Bon Repòs (Dad's) | **the Sweet Repose care home** / "the care home" | *Bon Repòs* = good rest. Never "residence" for Dad's. |
| el suplement d'aigua | **the water surcharge** | |
| el Banc de Vesper / el Banc | **the Bank of Vesper / the Bank** | Capital B when it means this bank. |
| Verdant Holdings | **Verdant Holdings** | |
| la Gran Subhasta de l'Aigua | **the Great Water Auction** | |
| la Junta de l'Aigua (ending) | **the Water Board** | |
| el sindicat (de Ferrum) | **the union** / place: **the union hall** | |
| la Festa Major (de la Foneria) | **the Foundry Carnival** | Catalan town festival → British carnival with a carnival queen. |
| la colla de teatre | **the amateur dramatics society** / "am-dram" in speech | |
| la llançadora dels jardiners | **the gardeners' shuttle** | |
| el moll de càrrega | **the loading dock** | Ramon's note says "the dock". |
| la sala de control | **the control room** | Under the central pool. |
| la piscina central | **the central pool** | |
| la reserva (del Magnat) / RESERVA | **the reserve / RESERVE** | "My personal reserve." |
| l'últim barril | **the last barrel** | Fixed. The Canteen's and, by the Magnate, his reserve: "My last barrel. Just in case." |
| el mapa de navegació | **the navigation map** | |
| els comunicadors de canell | **the wrist communicators** / "the communicator" | |
| la granja 7.788 / la finca 7.788 / Estació 7.788 | **farm 7788 / plot 7788 / Station 7788** | Write digits without separator. |
| el contracte 7.788 | **contract 7788** | No article: "Here: contract 7788." |
| crèdits, ₡ | **credits** | "48 crèdits el litre" → "48 credits a litre". |
| el preu de l'aigua | **the water price** / "the price" | |
| el mar d'Aqua | **the Aqua sea** / "the sea" | |
| el piquet | **the picket** | |
| la canalla (del piquet) | **the kids** (on the picket) | |

## 4. Inventory objects (`objectes.json`)

| Key | Catalan `nom` | English `nom` | English `amb_article` |
|---|---|---|---|
| comunicador | el comunicador | the communicator | the communicator |
| mosca | la Mosca | the Fly | the Fly |
| punta_flor | la punta de flor | the star bit | the star bit |
| tornavis | el tornavís | the screwdriver | the screwdriver |
| tornavis_flor | el tornavís de flor | the star screwdriver | the star screwdriver |
| escriptura | l'escriptura | the deeds | the deeds |
| contracte_7788 | el contracte 7.788 | contract 7788 | contract 7788 |
| sacs_llavors | els sacs de llavors | the sacks of seed | the sacks of seed |
| sac_llavors | el sac de llavors | the sack of seed | the sack of seed |
| albara | l'albarà | the delivery note | the delivery note |
| oli | la llauna d'oli / l'oli | the oil can | the oil can |
| clau_anglesa | la clau anglesa | the spanner | the spanner |
| injector | l'injector | the injector | the injector |
| fusible | el fusible de deu / el fusible | the ten-amp fuse | the fuse |
| paper_plata | el paper de plata | the foil | the foil |
| fusible_apanyat | el fusible apanyat | the bodged fuse | the bodged fuse |
| carta_juana | la carta de la Juana | Juana's letter | Juana's letter |
| nota_lia | la nota per a la Lia | the note for Lia | the note for Lia |
| motlle | el motlle | the mould | the mould |
| sorra | el sac de sorra fina / la sorra | the sack of fine sand | the sand |
| claus | les tres claus / les claus | the three keys | the keys |
| reg | el reg gota a gota / el reg | the drip hose | the drip hose |
| reg_foradat | el reg foradat / el reg | the unblocked drip hose | the drip hose |
| agulla | l'agulla | the needle | the needle |
| galleda | la galleda | the bucket | the bucket |
| galleda_plena | la galleda plena | the full bucket | the full bucket |
| carta_banc | la carta del banc | the Bank's letter | the Bank's letter |
| invitacio | la invitació | the invitation | the invitation |
| contracte_capitana | el contracte de la Capitana | the Captain's contract | the Captain's contract |
| pernil | el pernil | the ham | the ham |
| vestit | el vestit de reina / el vestit | the carnival queen dress | the dress |
| vestit_arreglat | el vestit arreglat / el vestit | the altered dress | the dress |
| targeta | la targeta de servei / la targeta | the staff pass | the pass |
| targeta_verne | la targeta de la Mosca | the Fly's work card | the Fly's work card |

Related terms: cargols de cap de flor → **star-head screws** ("shaped like a flower" may stay in descriptions);
goters → **drippers**; la corona d'engranatge → **the cog crown**; «targeta de treballador actiu» → **"active worker
card"** (fixed, in quotes on the fountain); carmanyola → **lunchbox**; entrepà → **sandwich**; llenties → **lentils**.

## 5. Rooms and hotspots (`sales.json` `*.nom`)

**Farm.** granja_pati **The farmyard**: porta_casa the house · porta_graner the barn · cami_port the path to the port ·
pou the well · bomba the Verne pump · canonada the Pipeline · panell_preu the price board · arbre the olive tree ·
tanca the fence · senyal_port the port signpost.
granja_casa **Dad's house**: porta the yard · calaix the drawers · videotelefon the videophone · quadre Mum's painting ·
caixa_forta the safe · bol the dog bowl · pots the jars · pica the sink.
granja_graner **The barn**: porta the yard · tractor Grandad's tractor · llavors the seed bank · reg the drip hose ·
caixa_eines the toolbox.

**Terra-2 port.** port_terra2 **Terra-2 port**: cami_granja the path to the farm · rampa the Canteen · tauler the
noticeboard · panell_preu the price board · canonada the Pipeline.

**Aqua.** aqua_port **Aqua port**: rampa the Canteen · escala_port the harbour steps · grua the crane · cistella the
basket · vaixells the stranded boats · panell_preu the price board · canonada the Pipeline.
aqua_fons **The seabed**: cistella the basket · porta_juana Juana's house · nanses the fish traps · boies the buoys ·
bassal the puddle · sorra the fine sand · ossos the fish skeleton.
casa_juana **Juana's house**: porta the way out · mapes the maps · llibres the books · aquari the aquarium · finestra
the porthole.

**The Canteen.** cantimplora_pont **The Canteen's bridge**: escala the hold · mapa the navigation map · radio the radio ·
pantalla the screen · finestral the viewport · seient the Captain's chair.
cantimplora_mapa **Navigation map**: terra2 Fly to Terra-2 · aqua Fly to Aqua · ferrum Fly to Ferrum · verdant Fly to
Verdant · palau Fly to the orbital palace · aqui We stay where we are.
cantimplora_bodega **The Canteen's hold**: rampa the ramp · escala the bridge · barril the last barrel · calaix Vet's
drawer · cafetera the coffee machine · nevera the fridge · tauler the kitchen board · carmanyola Tomàs's lunchbox ·
motor the engine · fusibles the fuse box · diposit the tank · carrega the cargo bay · llauna the oil can.

**Ferrum.** ferrum_carrer **Ferrum street**: rampa the Canteen · porta_sindicat the union hall · porta_fosa the foundry ·
font the Verne fountain · condensador the condenser · piquet the picket · comptadors the meters · panell_preu the price
board · canonada the Pipeline.
ferrum_sindicat **Ferrum union hall**: porta the street · bagul the trunk · pissarra the blackboard · motlles the moulds ·
cartells the posters.
fosa_forn **Foundry: the furnace**: porta the street · pas the casting floor · manxa the bellows · metall the meters for
melting · rascle the slag rake · tenalles the tongs · forn the furnace · termometre the thermometer · piquera the taphole.
fosa_colada **Foundry: the casting floor**: pas the furnace · gresol the crucible · grua_pont the crane controls · llit
the casting bed · sorra_pedra the sacks of grit · termometre the furnace thermometer · canal the channel.

**Verdant.** verdant_jardi **The residence garden**: rampa the Canteen · porta_residencia the residence · porta_cobert the
shed · flors the flowers · aspersors the sprinklers · reixa the drain grate · llancadora the shuttle · panell_preu the
price board.
verdant_cobert **The gardener's shed**: porta the garden · tomaquera the tomato plant · galleda the bucket · sacs the
fertiliser sacks · eines the tools.
verdant_residencia **The Magnate's summer study**: porta the garden · calaixera the bureau · paperera the gilded bin ·
arxivador the filing cabinet · quadre the portrait · finestral the window.

**Palace.** palau_galeria **The pool gallery**: porta_salo the auction hall · piscines the pools · aquari the aquarium ·
finestral the window · escales the chrome steps.
palau_salo **The auction hall**: porta_galeria the gallery · escenari the stage · pantalla the screen · safata the drinks
tray · cava the champagne · martell the gavel.
palau_servei **The service corridors**: ascensor the service lift · safates the trays · carro the flower trolley ·
canonades the pipes.
palau_control **The control room**: ascensor the lift · pany_t2 the T2 lock · pany_aqua the AQUA lock · pany_ferrum the
FERRUM lock · palanca the reserve lever · interfon the intercom · camera the camera.

**Cutscene rooms.** portada **Verne Water** · proleg_palau **The Magnate's office** · proleg_terra2 **Terra-2** ·
final_palau **The palace, at the end** · final_pluja **The farm, in the rain** · credits **Credits** · postcredits
**Ferrum, the fountain**.

Auction and foundry vocabulary: faristol → **the rostrum**; rematar → **knock down**; lot → **lot**; «Lot en revisió»
→ **"Lot under review."**; el reglament → **the rulebook**; objecció → **objection**; la cartera de deutors → **the
debtor portfolio**; el catàleg → **the catalogue**; «LLINDAR DEL BANC» → **"BANK THRESHOLD"**; la ratlla (vermella) →
**the red line**; executar les garanties → **call in the collateral**; «El Banc executa.» → **"The Bank forecloses."**;
garantia → **collateral**; aval → **guarantee**; actiu → **asset**; solvent → **solvent**; escòria → **slag**; manxa →
bellows; colada → casting; pedra picada → **grit**; sorra fina → fine sand.

## 6. Fixed and recurring phrases

| Catalan | English |
|---|---|
| per si de cas | **just in case** (always). |
| Això és el cas. / Aquest és el cas. | **This is the case.** (Plays off "just in case": keep the word "case".) |
| Per si de cas de què? De ser reina? / Per si de cas. / Fa trenta anys que espera un cas. | **In case of what? Of being queen?** / **Just in case.** / **It's been waiting thirty years for a case.** |
| Ja no cal per si de cas. | **No more just in case.** |
| Una mica de per si de cas està bé. | **A little just-in-case is fine.** |
| Ni jo hi veig el cas. (Vet) | **Even I can't see the case for it.** |
| «NO. PER SI DE CAS.» (barrel label) | **"NO. JUST IN CASE."** |
| gota a gota | **drop by drop** (the Magnate sells it drop by drop; the tomato drinks drop by drop). |
| «El reg no es toca, que encara serveix.» / «Que encara serveix.» | **"Don't touch the drip hose, it still works."** / **"It still works."** |
| El pare ho guarda tot. | **Dad keeps everything.** |
| No la ven. La guarda. | **He doesn't sell it. He keeps it.** |
| Price board (`preu.panell.N`): «AIGUA VERNE. Un litre: 48 crèdits. I la fletxa, cap amunt.» | **"Verne Water, one litre: 48 credits. And the arrow, pointing up."** (mixed case reads better aloud) |
| `preu.panell` (falling): «…Un litre, i la fletxa. Avui, cap avall.» | **"Verne Water, one litre, and the arrow. Today, pointing down."** |
| `preu.comunicador.N`: «48 crèdits el litre. I pujant.» / «Baixant. Que no pari.» | **"48 credits a litre. And rising."** / **"Falling. Don't let it stop."** |
| `preu.xifra`: «AIGUA VERNE · {preu_aigua} crèdits» | **"Verne Water: {preu_aigua} credits"** |
| Si el preu toca la ratlla, s'ho queda tot el banc. | **If the price touches the red line, the Bank takes the lot.** |
| «Ànima (opcional)» | **"Soul (optional)"**. Ending: "crosses out the soul box". Auction: "Do you accept souls as collateral?" |
| «targeta de treballador actiu» | **"active worker card"** |
| «VERNE S.A. CONTRACTA» | **"VERNE CORP. IS HIRING"** |
| Sol·licitud denegada / arxivada | **Application rejected / filed** |
| perfils compromesos / sostenibles | **committed profiles / sustainable profiles** ("sustainable" = needs no water: keep) |
| «PRECINTE PREVENTIU… Només hi pot entrar la propietat.» | **"PRECAUTIONARY SEAL… Only the Owner may enter."**; «Benvinguda, propietat.» → **"Welcome, Owner."** |
| «Etiqueta rigorosa.» | **"Strictly formal dress."** |
| «Rumb a Aqua · 9 hores» / «Rumb a X» | **"Course for Aqua · 9 hours"** / **"Course for X"** |
| La Cantimplora tus, tremola, s'enlaira… | **The Canteen coughs, shudders, takes off...** |
| Set dies després / Tres setmanes després | **Seven days later / Three weeks later** |
| Ara necessites les dues. (`sync.titol`) | **Now you need them both.** (Suma Zero) |
| Acte 1 · L'aigua que no hi és | **Act 1 · The water that isn't there** |
| Acte 2 · Qui no treballa no beu | **Act 2 · No work, no water** |
| Acte 3 · Vint-i-tres piscines | **Act 3 · Twenty-three pools** |
| `missions.json` act titles (`mis.acteN.titol`) | Same without "Act N ·": **The water that isn't there / No work, no water / Twenty-three pools** |
| Final title «Plou» | **Rain** |
| vaga / vaguistes / fer vaga / cap de la vaga | **strike / strikers / go on strike / strike leader** |
| l'assemblea | **the meeting** |
| subhasta / Avui no venem aigua. Venem set. | **auction / "Today we're not selling water. We're selling thirst."** |
| «Lots u a quatre: el subsòl de Terra-2, deu anys. Per comarques.» | **"Lots one to four: the Terra-2 subsoil, ten years. By county."** |
| Hem menjat llenties. (Tomàs's reports, running gag) | **We had lentils.** (same words every time, and in the flight log) |
| vella i bòrnia | **an old one-eyed woman**; her radio cry: **"Sorry, sorry! I'm old and I've only got one eye!"** |
| Fes-ho bé. / No sé què feu. Feu-ho bé. (Dad) | **"I don't know what you're doing. Do it well."** |
| És nou per a mi també. (Iri, twice: to Tomàs and Ramon) | **It's new to me too.** (identical both times) |
| Jo sé com funciona. No sé com es fa servir. (Vet; also radio) | **I know how it works. I don't know how to use it.** |
| «Res que mengi sense pagar.» (Captain on animals) | **"Nothing that eats without paying."** |
| Pagament en espècie | **Payment in kind** |
| Juana on radio: «Juana. Digueu.» | **"Juana. Go ahead."** |
| Mosca: porta-ho a l'altra. | **Fly: take it to the other one.** |
| `mosca.envia.X.iri` «Mosca: porta {obj} a l'Iri.» | **"Fly: take {the object} to Iri."** |
| `mosca.arriba.X` «La Mosca arriba brunzint amb {obj}.» | **"The Fly buzzes in with {the object}."** |
| `safata.posa.X` | **"I leave {the object} on the tray, among the glasses. A waiter will take it all down to the service corridors."** (*al servei* = the service area, where Vet is; it is the clue) |
| `safata.recull.X` | **"On the tray, among the empty glasses: {the object}."** |
| `donar.dona.X` «Té: {obj}.» | **"Here: {the object}."** |
| UI (`interficie.json`) | Reuse Suma Zero's `en/interficie.json` wording verbatim wherever the key exists there (verbs, menu, controls, "Hint", "Got it", "THE END"). |

## 7. Wordplay and culture-bound jokes

| # | Key(s) | Catalan | Why it doesn't travel | English |
|---|---|---|---|---|
| 1 | many | **Cantimplora** (ship) | Water canteen as a ship's name. | **the Canteen** (see §3). |
| 2 | pj.capitana.*, dlg.capitana.portar.2 | **Capitana Or** + «ni per tot l'or de Vesper» | *or* = gold. | **Captain Gold** + "not for all the gold in Vesper. Not for all the water either: it's worth more." |
| 3 | pj.fidel.*, dlg.fidel.* | **Fidel** | Faithful-servant name. | **Sterling** (§2). |
| 4 | paperera.2, palau_galeria.entra.2, dlg.holm.* | **Sra. Pruna** «Ja tinc set de debò» | plum. | **Mrs Prune** ("I'm genuinely thirsty now"). |
| 5 | Brau 40 | tractor brand = bull | — | **Taurus 40**. |
| 6 | barril, rosa.cas, final.plou.21/26 | **per si de cas / això és el cas** | Catalan "case" pun. | Works: **just in case / this is the case** (§6). |
| 7 | acte.2, piquet.1, proleg_palau.entra.7 | **Qui no treballa no beu** (from "qui no treballa no menja"); placard flipped: «QUI NO BEU NO TREBALLA» | Proverb. | **"No work, no water"**; placard **"NO WORK, NO WATER"** crossed out, under it **"NO WATER, NO WORK"**. Magnate: "Then let them. No work, no water." |
| 8 | dlg.bru.canalla.mosca | «Una **esquirola** amb hèlices» | *esquirol* = squirrel and strikebreaker. | **"A scab with propellers. I'm not explaining that to the meeting."** |
| 9 | dlg.lia.nota.1, obj.nota_lia.desc | Ramon writes «cas» with two s when nervous; note «Lia: fes-los cas…» | Spelling joke tied to "fes cas". | Note: **"Lia: lisen to them. I'll come for you at the dock. Dad."** Lia: **"It's his writing. He leaves the T out of 'listen' when he's nervous."** (TTS reads "lisen" as "listen", fine.) |
| 10 | dlg.tomas.girar.7 | «A les ordres, pilot. Bé: a les ordres no. Amb les ordres.» | Idiom twist. | **"Reporting for duty, pilot. Well. Double duty."** (he's now a double agent) |
| 11 | dlg.nil.tomaquera.1 | «Gasten aigua, es moren i no es **revaloren**.» | — | **"They use water, they die, and they don't appreciate."** (value / gratitude pun, better in English) |
| 12 | dlg.fidel.tractor.6 | «Els actius no arrenquen. Valen.» | — | **"Assets don't run, madam. They appreciate."** (echoes #11 on purpose) |
| 13 | dlg.verne_galeria.aigua.1 | «Jo no em bec l'estoc.» | — | **"I don't drink the stock."** (stock = goods and shares) |
| 14 | carmanyola.7 | «la Vet ha dit "collons" tres vegades» | Catalan swear. | **"Vet said 'bollocks' three times today."** |
| 15 | dlg.teclat.titus.6 | «Ens l'han venut dues vegades.» | sell / sell out. | **"A well for a tractor that won't start. We got done twice."** |
| 16 | dlg.pare.torna.1 | «Que no tinc res al foc. Ni aigua per bullir-lo.» | "have something on the fire" = busy. | **"Again? I've nothing on the stove. Not even water to boil."** |
| 17 | font.mosca.6, kessel | **drets** = rights and water/air rights | — | Works: **"rights"**, **"air rights"** ("one minute working for Verne and she's got more rights than the whole picket"). |
| 18 | contractacio.aigua | «perfils sostenibles» | — | **"sustainable profiles"** (keep, it lands). |
| 19 | calaix.2 (granja), precinte.5 | Offer of **«un crèdit»** for the farm | *crèdit* = one credit / a loan. | **"one credit"** ("If we haggle, maybe two."). |
| 20 | pj.verne.1 | «somriure de lloguer» | — | **"a smile for hire"**. |
| 21 | pj.fidel.1 | «un ull per a la cara i un altre per a la cartera» | — | **"one eye for your face and one for your wallet"**. |
| 22 | pj.dividend.4 | «Segur que mossega en crèdits.» | — | **"Bet he charges by the bite."** |
| 23 | dlg.fidel.qui.1 | «distingir la gent solvent de la gent» | — | **"to tell solvent people from people."** |
| 24 | porta_residencia.2, dlg.fidel.servei | «El servei, pel darrere.» «La casa/residència no té darrere.» | — | **"Staff round the back." "The house hasn't got a back."** |
| 25 | dlg.juana.bru.3, dlg.bru.opt.juana | «li dec una cervesa. D'aigua.» | — | **"I still owe him a pint. Of water."** |
| 26 | palau_salo.cava.*, dlg.holm.torna.1, dlg.tomas.mare.6 | **cava** | Catalan sparkling wine. | **champagne**: "Verdant champagne. From plastic grapes, no doubt."; "Enjoy the champagne. We're not paying for it."; "no champagne stains". |
| 27 | Festa Major | town festival queen | Culture-bound. | **Foundry Carnival queen**, **the carnival queen dress**. |
| 28 | pernil, carmanyola, entrepà, llenties | Iberian food | — | **ham, lunchbox, sandwich, lentils** (no jamón). |
| 29 | palau_salo.entra.2 | «Per comarques» | Catalan counties. | **"By county."** |
| 30 | cartells.1 | «1998: QUI FA EL FERRO, FA EL PREU.» | Slogan rhyme. | **"1998: WE MAKE THE IRON, WE MAKE THE PRICE."** |
| 31 | porta_sindicat.1 | «VAGA. AQUÍ NO ES VEN RES.» | — | **"ON STRIKE. NOTHING FOR SALE HERE."** |
| 32 | pissarra.1 | «Hi ha més torns que aigua.» | *torns* = shifts/turns. | **"Strike rotas and water rotas. More rota than water."** |
| 33 | sorra (several) | «fina com farina» | Rhyme. | **"fine as flour"** (fixed, every time). |
| 34 | obj.motlle.desc | «Pesa com un remordiment.» | — | **"Heavy as a guilty conscience."** |
| 35 | obj.galleda_plena.no | «La Mosca porta de tot menys aigua. Ironies.» | — | **"The Fly carries anything but water. Irony."** |
| 36 | dlg.mapa.palau.1 | «ni un mosquit… un mosquit molt gros» | Fly/mosquito link. | **"won't let a gnat dock. And the Canteen is a very big gnat."** |
| 37 | final.plou.3/4 | «Jo soc el Magnat Verne.» «Era.» | — | **"I am the Magnate." "Were."** |
| 38 | final.plou.7/8 | «Era meva.» «Ara és d'en Dividend.» (the pool / the water) | — | **"It was mine." "Now it's Dividend's."** |
| 39 | final.plou.14 | umbrella kept six years "per si de cas"; now it rains, «me'l guardo» | — | **"I've kept this umbrella six years, just in case. Now it's raining, I'm keeping it."** |
| 40 | final.plou.48–52 | «No. Està. En venda.» «…Tot està en venda.» | — | **"No. It's. Not. For sale." "...Everything's for sale."** |
| 41 | esc.esc1.6/7, iri.2/3 | Iri "rented the Captain her own engine" and kept the carburettor; «Amb interessos.» | — | **"rented her own engine back to her and returned it without the carburettor"**; "I rented it to her."; "With interest." British **carburettor**. |
| 42 | aqua_port.escala_port.2 | «L'aire, de moment, encara no el ven ningú.» | Sets up Kessel. | **"Nobody sells air. Yet."** |
| 43 | dlg.capitana.aigua.5 | «confon tenir amb ser» | — | **"He confuses having with being."** |
| 44 | dlg.nil.regada.2 | «les plantes de plàstic piquen» | — | **"Bring gloves: plastic plants prickle."** |
| 45 | ferrum_sindicat.bagul.6 / .cas.iri | «No em posaria això ni morta.» «Ni morta… però viva i de gala, potser.» | — | **"Wouldn't be seen dead in it." / "Wouldn't be seen dead in it, I said. Alive and at a gala, maybe. Just in case."** |
| 46 | aqua_fons.bassal.1 | «Hi cap una gavina. Si s'aprima.» | — | **"Room for one seagull. If it breathes in."** |
| 47 | port_terra2.panell_preu.2 | «Verne no gasta imaginació: gasta panells.» | — | **"Verne doesn't spend on imagination. It spends on price boards."** |
| 48 | canonada (port) | «el cel té un tub de reg» | — | **"as if the sky's on a hosepipe."** |
| 49 | dlg.pare.escriptura.1–3 | «Darrere de la mare.» «La mare està morta.» «Del quadre de la mare, filla. Quina mainada.» | — | **"Somewhere safe. Behind your mum." "...Mum's dead, Dad." "Mum's painting, love. Honestly, you two."** |
| 50 | final.plou.19 | «No ens hi posem medalles.» | — | **"Let's not pin medals on ourselves."** |
| 51 | pj.diu.1/2 | "l'únic de Vesper que no paga res / no participa en l'economia" | — | **"the only one in Vesper who pays for nothing" / "He doesn't take part in the economy."** |
| 52 | default lines (`ui.defecte.*.iri/vet`) | Iri prices and haggles; Vet diagnoses and keeps things. | — | Keep the angle per line: Iri ("Not worth the trip.", "Bad customer."); Vet ("Just in case? No. Even I can't see the case for it."). |

Placeholders and game data that must not change: `{preu_aigua}`, `{temperatura}`, `{lot}`, `{lots}`, `{titol}`,
`{teclat_1..5}`; keypad letters (M V T B / A E I O / R T N L / I N U E / A E S O) and the answer TITUS; lock labels T2,
AQUA, FERRUM; numbers 48, 64, 97, 112, 30, 31, 29, 60, 33 fish, 23 pools.

## Decisions confirmed by the user (binding)

- Title: **Verne Water**. Ship: **the Canteen**. Captain Gold, Sterling, Mrs Prune: confirmed. Everything else in this
  glossary stands.
- **No art is redrawn** for the ship: the hull still has "CANTIMPLORA" painted on it, and other painted signs in the
  backgrounds stay in Catalan. So no English line may quote or read out a painted word as if it were English (don't
  write "the hull says CANTEEN" or "the sign reads NO SWIMMING"); describe signs without quoting them, or quote them
  as foreign ("a sign in big red letters forbidding swimming").
- Hints that tell the player to switch sister open with **"As Iri, ..." / "As Vet, ..."** (Catalan «Amb l'Iri, ...»),
  never "Iri: ...", which looks like a speaker label in subtitles.
- Spoken lines never name the map hotspots ("Fly to Aqua"): say "choose Aqua". In spoken text the locks are "the T2
  lock, the Ferrum lock, the Aqua lock" (capitals only in hotspot names).
- Independent review applied on 2026-12-04 (dialogues, rooms, hints, UI, items, endings). Text frozen for recording.
- Second independent review on 2026-12-04 (4 reviewers, all files): ~40 small fixes applied (spoken lock names in
  normal case, the Fly is always "she", hint wording, a few calques), plus the missing HUD keys `ui.botons.*`.
  Text definitive for recording EN voices.
- Third independent review on 2026-12-04 (3 reviewers, all files): nothing blocking. Fixed `pista.agulla.3` (only Iri
  hears it, but only Vet can open her drawer: now "As Vet, ...", Catalan too), Vet's hints `mosca_targeta_vet.3` and
  `precinte_vet.3` (also in Catalan, which still used «L'Iri: ...»), and 6 small English wordings. **Text final.**
