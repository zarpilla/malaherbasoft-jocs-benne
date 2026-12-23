<!-- Glossari de l'adaptació anglesa de Ni un ou (2026-12-23). Mana sobre game/locales/en/. Les decisions marcades «(user's call)» són provisionals. -->
# Ni un ou → English: binding glossary

Use these spellings exactly, in every file. **British English** (as Verne Water and Zero Sum). This is an adaptation,
not a gloss: jokes and references must land for someone who has never been to Catalonia, but the story, the clues and
what each line gives the player must not change.

## 0. House rules

- **Length:** keep each line about as long as the Catalan, never much longer. Every spoken line is recorded with
  ElevenLabs and paid per character.
- **No speeches.** The characters don't lecture; the criticism is in things (the taped-over logo, the foundation's
  slogan, the summit poster). Dry humour, short sentences.
- **Names of objects and hotspots** (`*.nom`, `obj.*.nom`, `obj.*.amb_article`): lower case with "the" ("the bolt
  cutters"), because the engine builds sentences with them. **Room names** (`sala.<room>.nom`) start with a capital
  ("The pantry", "Engine room").
- **Catalan personal articles go**: «en Bastida» → "Bastida", «la Juana» → "Juana", «el Marcel» → "Marcel".
- **Placeholders** (`{objecte}`, `{sala}`, `{senyal}`...) stay exactly as they are. Never translate what is inside the
  braces.
- **Quotes:** Catalan «...» → "..." (straight double quotes); a quote inside a quote → '...'.
- **For the voices (TTS):** no abbreviations that are read letter by letter ("No.", "approx."); write "OK", not "ok".
  Stage directions in brackets stay as they are in the Catalan (they are removed before recording).
- Numbers, times and game data stay the same (channel 9, channel 6, tank 2, Sample 7, Point 7, SK-4, 22 / 10 / 5
  hours, 03:00, 15:10, Pili 65, the password **Pilar**, 1984, 300,000 euros, 94 minutes).

## 1. Title, ship, organisations, slogans

| Catalan | English | Note |
|---|---|---|
| **Ni un ou** (title, `joc.titol`) | **Not One Egg** | (user's call) Juana's line in the prologue is the title: «Ni un ou.» → "Not one egg." Final card «Ni un ou. Encara.» → **"Not one egg. Yet."** |
| **l'Arenga** (the ship) | **the Arenga** | Decided by the user (2026-12-23): the name stays in Catalan, as painted on the hull. With "the": "the Arenga", "aboard the Arenga". Map title «PLÀNOL D'EMERGÈNCIA · ARENGA» → **"EMERGENCY PLAN · ARENGA"**. *Arenga* means herring: the fish itself stays "herring". |
| Mar Obert (the NGO) | **Open Sea** | "Open Sea's office", "the Open Sea office". |
| Skarn (mining company) | **Skarn** | Slogan «Els metalls de la transició verda» → **"The metals of the green transition."** |
| Fundació Blau Net | **the Clean Blue Foundation** / **Clean Blue** | *Blau net* = clean blue. Slogan «Per un mar més net, junts» → **"For a cleaner sea, together."** When a character means «és una fundació» (= a good cause, not a front), say **"a charity"**. |
| Valmark, Port Hallen | **Valmark, Port Hallen** | Valmark is the country, Port Hallen its port. |
| Galway (Irlanda) | **Galway** (Ireland) | |
| Cimera dels Oceans | **the Oceans Summit** | Poster: «Patrocinada per Skarn. Els metalls de la transició verda.» → "Sponsored by Skarn. The metals of the green transition." |
| el Punt 7 | **Point 7** | |
| la Mostra 7 | **Sample 7** | Label «Mostra 7 — Punt 7 — SK-4» → **"Sample 7 — Point 7 — SK-4"**. |
| el marcador (químic) de Skarn | **Skarn's tracer** / the chemical tracer | |
| Minamata (al Japó) | **Minamata, in Japan** | |

## 2. Characters

| Key | Catalan | English | Voice and register |
|---|---|---|---|
| iri | Iri | **Iri** | Second engineer, 28. Quiet with people, chatty with engines ("You're not broken. You're complaining. I know."). Short, practical lines. Calls Bastida **"Ernest"**. Her hints talk like a mechanic. |
| vet | Vet | **Vet** | A&E doctor, 32, sacked for telling her manager what she thought of the cuts. Cheeky, charming, lies when needed. Knows nothing about ships ("The bow's the pointy end, right?"). Her hints are medical: «Diagnòstic:» → **"Diagnosis:"**, «Símptomes:» → **"Symptoms:"**, «Tractament:» → **"Treatment:"**, «Pronòstic:» → **"Prognosis:"**. |
| diu | Diu | **Diu** | Iri's cat, a stowaway. «Mrrau.» → **"Mrrow."** Untouchable. Marcel calls him «Capità» → **"Captain"**. |
| bastida | Ernest Bastida | **Ernest Bastida** / **Bastida** | Bosun, 63, a legend. Warm, slow, pipe. Calls Iri «noia» → **"kid"**, and Vet «doctora» → **"Doc"**. «el nus Bastida» → **"the Bastida knot"**; «la volta de més» → **"the extra turn"**. «Deu minuts» → "Ten minutes." |
| capitana | Capitana Roig | **Captain Roig** / **the Captain** | 55, dry and honest. Addressed as **"Captain"**. |
| juana | Juana Ferrer | **Juana Ferrer** / **Juana** | Biologist who counts herring eggs. Wants to be left alone. «És com una planta, però amb més ansietat» → **"She's like a houseplant, only more anxious."** |
| nadia | Nadia Vidal | **Nadia Vidal** / **Nadia** | Freelance journalist, broke. |
| marcel | Marcel | **Marcel** | Deckhand, grumpy conspiracy theorist; believes in ghosts. |
| tomas | Tomàs | **Tomàs** | The cook. Takes offence easily, forgives at once. Keep the accent (as in the other games). |
| lind | Hedda Lind | **Hedda Lind** / **Ms Lind** | Skarn's head of communications. Never raises her voice; says "inconvenience" for "crime". |
| rut | Rut | **Rut** | On duty at Open Sea's office, only by radio. |
| (only mentioned) | Ferran (el metge d'abans) | **Ferran** (the old doctor) | |
| (only mentioned) | Pilar Solà Puig, «Pili» | **Pilar Solà Puig**, **"Pili"** | Juana's mother. The password is **Pilar**. «Pili 65» stays. |
| tele | la tele | **the TV** | |

Forms of address: doctora → **"Doc"** (Bastida) or **"Doctor"** (others); capitana → **"Captain"**; noia → **"kid"**.

## 3. The ship: places

| Catalan (`sala.*.nom`) | English | Map label (`ui.mapa.sala.*`) |
|---|---|---|
| Camarot de l'Iri | **Iri's cabin** | Cabin |
| Passadís de baix | **Lower corridor** | Lower corridor |
| Sala de màquines | **Engine room** | Engines |
| Taller | **Workshop** | Workshop |
| Rebost | **Pantry** | Pantry |
| Dipòsit 2 | **Tank 2** | Tank 2 |
| Pallol | **Storeroom** | Stores |
| Sala de bombes | **Pump room** | Pumps |
| Passadís | **Corridor** | Corridor |
| Menjador | **Mess** | Mess |
| Cuina | **Galley** | Galley |
| Infermeria | **Sickbay** | Sickbay |
| Laboratori | **Lab** | Lab |
| Cabina de la Capitana | **Captain's cabin** | Captain |
| Pont | **Bridge** | Bridge |
| Sala de ràdio | **Radio room** | Radio |
| Pal | **Mast** | Mast |
| Coberta de popa | **Aft deck** | Aft |
| Coberta de proa | **Foredeck** | Bow |
| Caixa de cadenes | **Chain locker** | Chains |
| Punt 7 / Galway / Crèdits / Postcrèdits | **Point 7** / **Galway** / **Credits** / **Post-credits** | |

Ship words: proa **bow** (a proa = "up at the bow" / "forward"), popa **stern** (a popa = "aft"), babord / estribord
**port / starboard**, coberta **deck**, la coberta de baix **the lower deck**, sentina **bilge**, borda (the side)
**the rail** / per la borda **overboard**, contramestre **bosun**, maquinista **engineer**, segona maquinista **second
engineer**, cap de màquines **chief engineer**, zòdiac **the inflatable** (or "the RIB"), grua **the crane**, trincar
**lash**, salpar **sail** / **cast off**, atracar **dock**, escala (port call) **stop** ("a stop at Port Hallen"),
guardacostes **coastguard cutter**, aigües de Valmark **Valmark waters**.

## 4. Objects and hotspots that recur in clues

| Catalan | English |
|---|---|
| el walkie (canal 9, canal 6) | **the walkie** (channel 9, channel 6) |
| el tub de veu, la boca del tub de veu | **the speaking tube**, **the speaking-tube mouth** |
| el muntacàrregues, la safata (del muntacàrregues) | **the dumbwaiter**, **the tray** |
| el quadern | **the notebook** (shared by both) |
| la llibreta de màquines | **the engine log** |
| la maceta (de goma) | **the mallet** (rubber mallet) |
| la falca de baix de la porta | **the bottom dog of the door** (the wedge clip of a watertight door) |
| la vàlvula de presa de mar, el volant | **the seacock**, **the handwheel** |
| la clau de vàlvules | **the valve key** |
| el quadre de la bomba, la brida | **the pump panel**, **the lashing** (not "cable tie": it holds a knot) |
| la vàlvula de tres vies: BORDA / SEPARADOR | **the three-way valve: OVERBOARD / SEPARATOR** |
| el separador d'aigües oleoses | **the oily-water separator** |
| el sensor de sentina, el repetidor d'alarmes | **the bilge sensor**, **the alarm repeater** |
| la cisalla (amb una dent mellada) | **the bolt cutters** (with a chipped jaw) — plural: "they", "the bolt cutters are..." |
| la llitera de rescat, el travesser | **the rescue stretcher**, **the crossbar** |
| el tram de cable tallat, el cable i connector | **the cut length of cable**, **the cable and connector** |
| la ràdio de llarg abast, el panell, la tapa del panell | **the long-range radio**, **the panel**, **the panel cover** |
| el portàtil, l'USB | **the laptop**, **the USB stick** |
| el terminal de satèl·lit, l'antena | **the satellite terminal**, **the antenna** |
| el plànol (d'emergència) | **the deck plan** (the emergency plan) |
| la clau antiga (d'en Tomàs) | **the old key** |
| la clau de tubs | **the pipe wrench** |
| el registre del dipòsit 2 (manhole) | **the tank 2 hatch**; «el registre» alone, in the pantry and tank 2 → **the hatch** |
| les frontisses | **the hinges** |
| la carcassa del filtre | **the filter housing** |
| el registre de fundacions, la pàgina del registre | **the register of foundations**, **the register page** (don't confuse with the hatch) |
| el contracte (de Blau Net) | **the contract** |
| els cadenats, l'inventari (del pallol) | **the padlocks**, **the inventory** |
| la caixa de cadenes, l'escotilla | **the chain locker**, **the hatch** |
| la cambra freda, l'armari de les olles | **the cold room**, **the pot cupboard** |
| el passaplats | **the serving hatch** |
| les fitxes mèdiques | **the medical records** |
| el missatger de satèl·lit (d'en Bastida) | **the satellite messenger** |
| el telèfon de satèl·lit (de la Nadia), l'escàner | **the satellite phone**, **the scanner** |
| la pipa, el passamuntanyes | **the pipe**, **the balaclava** |
| l'entrepà de truita | **the omelette sandwich** |
| sardines (de llauna, de Portugal) | **sardines** (tinned, from Portugal) |

## 5. Fixed phrases and wordplay

| Catalan | English | Note |
|---|---|---|
| «Ni un ou.» | **"Not one egg."** | Prologue, title, final card. |
| «el gat no té polzes» | **"the cat hasn't got thumbs"** | Running gag: "But the cat hasn't got thumbs." / Credits: "No cat opened any valve... He hasn't got thumbs." |
| «un motor molt expressiu» | **"a very expressive engine"** | Credits: "With the participation of the Arenga's engine." |
| «Depèn de la ràdio.» | **"Depends on the radio."** | Nadia: "...Wouldn't you?" Vet: "Depends on the radio." |
| «Soc el millor error de càlcul que tindran mai.» | **"I'm the best miscalculation they'll ever make."** | After "You're a miscalculation." |
| el codi flam: «Flam.» = tot va bé; «gelatina» = corre | **the flan code**: "Flan." = all good; **"jelly"** = run | The flan "has to rest a night. Like people." |
| «Un nus ha de tenir un secret.» | **"A knot should keep a secret."** | |
| «on ningú no beu» (el dipòsit 2) | **"where nobody drinks"** | Juana's riddle for tank 2 ("NOT DRINKING WATER"). |
| «Ell no. Ell, mai.» | **"Not him. Never him."** | |
| «Mira, jo no soc dolenta. Soc pobra. És diferent.» | **"Look, I'm not bad. I'm broke. It's different."** | |
| «És un tub de llautó de 1984. Respecte.» | **"It's a brass tube from 1984. Show some respect."** | |
| «Falten 22 hores» (titles) | **"22 hours to go."** | Same for 10 and 5. |
| Acte 1 · Aigua a la sentina / Acte 2 · Algú escolta / Acte 3 · Mostra 7 | **Act 1 · Water in the Bilge / Act 2 · Someone's Listening / Act 3 · Sample 7** | |
| «Ara necessites les dues.» | **"Now you need both of them."** | |
| «AIGUA NO POTABLE» | **"NOT DRINKING WATER"** | |
| «Primera plana» / «Testimonis» / «Pàgina 4» (endings) | **"Front Page" / "Witnesses" / "Page 4"** | |
| «Ara no.» (closed doors, `obertes.*`) | **"Not now."** | Then what to do instead, as in Catalan. |

## 6. Terms fixed while translating (2026-12-23)

| Catalan | English |
|---|---|
| campanya (a research voyage) | **campaign** ("two campaigns back") |
| les postres (the flan trap) | **the pudding** ("behind the pudding"; "Tonight's pudding is a lie.") |
| les revisions (mèdiques) | **check-ups** |
| «el tècnic» (Lind's man on board) | **"the technician"** |
| patró únic (de Blau Net) | **sole backer** |
| el registre de la Juana (her log) | **Juana's log** (not the hatch, not the register page) |
| la caixa del pont | **the safe on the bridge** |
| el SAI (bateria del terminal) | **the battery** ("BATTERY: {sai} turns") |
| un pam i mig | **a foot long** |
| el paper de l'Iri / de la Vet | **Iri's note** / **Vet's note** |
| Osca | **Huesca** |
