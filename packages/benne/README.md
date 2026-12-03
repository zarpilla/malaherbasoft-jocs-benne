# El motor de Benne, compartit

El motor de [Benne](https://benne.games/) que fan servir tots els jocs: `src/engine`, `src/editor`,
`src/types`, els scripts, Electron, les configuracions de Vite i els HTML dels editors. És un de sol:
**s'edita aquí** i val per a tots els jocs.

## Com arriba a cada joc

Vite, tsc, Electron i l'extensió de VS Code esperen el motor dins el projecte Benne de cada joc
(`games/<joc>/<joc>/src/engine`...). Per això cada projecte en té una còpia, que fa `npm run motor`
(`copia.mjs`):

- copia tots els fitxers d'aquesta carpeta (menys `copia.mjs`, `package.base.json` i aquest README);
- els deixa de **només lectura**, perquè no s'editin allà per error;
- esborra els que ja no hi són (`.motor-copiat.json`) i els treu de git (un bloc al `.gitignore`);
- posa al dia els scripts i les dependències del `package.json` del projecte des de `package.base.json`
  (el nom, `benne` i les dependències pròpies del joc es conserven). Si canvien, cal `npm install`;
- copia el `LLICENCIES.txt` del joc (`games/<joc>/`), si en té, a `public/`: s'edita allà, i el build el porta a `dist/`.

Es fa sola abans de `npm run dev`, `npm run build` i les previsualitzacions. Amb `npm run dev`, a
més, cada fitxer d'aquí que canviï es torna a copiar a l'instant (`benneMotorSyncPlugin` a
`vite.config.ts`), i el joc es recarrega.

Per actualitzar Phaser o qualsevol altra dependència del motor: `package.base.json`, i després
`npm run motor && npm install` a cada projecte Benne.

## Canvis propis respecte de Benne

Benne és de codi obert i aquest motor en surt, amb canvis nostres:

- `stayBlackOnEnter()`: la sala no es mostra fins a un `fadeIn()` (títols sobre negre abans d'una sala);
- el text de pantalla (Display Text) per sobre del fos a negre;
- veu al text de pantalla: `display('|<número>| text')` fa sonar `assets/audio/voice/narrator<número>` mentre es
  mostra (la mateixa marca que `say`), i la talla en tancar-lo; és la veu del narrador;
- al build, les veus van en paquets d'1 MB com a màxim, per idioma i personatge (`vite-plugin-benne-voices.ts`; itch.io no accepta més de
  1.000 fitxers), i el joc en demana només el tros de cada línia; amb `dev`, van soltes;
- `game.setVoiceFolder('en')`: les veus d'un altre idioma, a `assets/audio/voice/en/`;
- `walkToLabel` a `game-config.json`, per traduir «Walk to»;
- `shade.set(alpha, { color, seconds })`: una capa de color damunt de la sala i dels personatges, per sota de la
  interfície i del text (una sala sense llum); passa d'una sala a l'altra fins que es canvia;
- `setOutfit()`: la roba d'un personatge (prova `<roba>IdleD`, `<roba>WalkL`... abans que les normals);
- `speech.clickProtectMs` a `game-config.json`: els primers mil·lisegons d'una línia, un clic no la salta;
- `game.isBusy`: si ara mateix es diu una línia, hi ha una conversa oberta, una cinemàtica o un vídeo (les rondes
  dels personatges s'hi aturen);
- `width` als controls de GUI en BenneScript (un text: l'amplada del que mostra ara), per posar dos textos de
  colors diferents l'un al costat de l'altre (el verb apagat i el nom de la frase del HUD tàctil);
- `settings.voiceVolume`: el volum de les veus, com el dels efectes i la música (es desa a `settings:voiceVolume`; per
  defecte, `audio.dialogueVolume` de `game-config.json`). El control del menú d'opcions l'hi posa
  `adapters/benne/volum-veus.ts`;
- `pauseGame` a una GUI modal: mentre és oberta, el joc s'atura (temporitzadors, tweens, caminades), i Esc la tanca;
- les partides desades al `localStorage` amb una clau per joc (`VITE_BENNE_GAME_ID`, del nom del
  `package.json` del projecte), perquè dos jocs al mateix origen no comparteixin partides.
- el favicon de Mala Herba Soft (`favicon.ico` i `favicon.svg`), a `index.html`; els fitxers són al `public/` de
  cada joc.
- la descripció i la targeta per compartir l'enllaç (`description` i `url` al bloc `benne` del `package.json`
  del joc, i `public/portada.png`), i `lang="ca"`.
- per a pantalles tàctils (els fa servir Aigua Verne): `inputProfile.holdVerb` i `holdMs` a `game-config.json`
  (mantenir premut una cosa fa aquest verb; un toc curt fa el del botó principal, en aixecar el dit;
  `src/engine/verbs/holdGesture.ts`), un verb d'objecte (`usesItem`) com a botó principal fa «Usa X amb...» quan hi ha
  un objecte a la mà, i tocar un objecte de l'inventari que té `defaultVerb` fa aquest verb en lloc de prendre'l a la
  mà (el plànol de Ni un ou s'obre d'un toc), i `game.showClickables(segons)` marca un moment tot el que es pot
  clicar; `game.showThreads(ids, segons)` hi dibuixa uns filaments que brillen, de la protagonista a unes coses de
  la sala (props, zones o personatges): la lupa de L'Última Arrel (`RoomScene.showThreads`);
- alçada adaptable (Aigua Verne): amb `resolution.minHeight` a `game-config.json`, el joc tria en arrencar una alçada
  entre aquesta i `resolution.height` segons la proporció de la pantalla (presa en apaïsat), perquè un mòbil 20:9 i un
  monitor 16:9 quedin plens. Les GUI es dissenyen a l'alçada mínima i `anchorY` (a la GUI o a cada control: `top`,
  `center`, `bottom`, `stretch`) diu on van si la pantalla és més alta; a les sales, `viewAnchorY` (0 dalt … 1 baix)
  fixa la càmera quan la sala és més alta que la pantalla. `pointer.screen` i `game.screenSize` en BenneScript. Si la
  finestra canvia de forma (mida, pantalla completa, mòbil girat), es torna a triar l'alçada i, en un moment quiet
  (sense interacció, diàleg, cinemàtica ni menú obert), la sala es refà com en carregar una partida, amb l'estat
  passat a JSON i tornat a entrar (`src/engine/adaptiveResize.ts`; no toca cap partida desada);
- el text d'un botó de GUI es pot canviar des d'un script (`.text`, com als controls de text): ho fa servir el canvi
  d'idioma (`pintaGui`, adapters/benne/runtime/narrative.ts);
- una pantalla de càrrega a `index.html` (el nom del joc i una barra que segueix el loader de la `BootScene`;
  vegeu `src/engine/bootLoadingScreen.ts`), amb els colors de cada joc (`colors` al bloc `benne` del `package.json`)
  i, si el joc té més idiomes, el nom i «Carregant» en cada un (`idiomes` al mateix bloc).
- la llum de la sala sobre els personatges (`characterLights` al `.room.json`: un `ambient` i llums puntuals amb
  `x`, `y`, `radius`, `color`, `intensity` i, si cal, `whenPropVisible`): cada fotograma es mira la llum als quatre
  cantons del sprite i es posa com a tint en mode overlay (gris 0.5 = com està dibuixat), de manera que un mateix
  tint enfosqueix i acoloreix. Substitueix el tint de les regions a la sala (`src/engine/room/characterLights.ts`).
- art de sala més dens (`artScale` al `.room.json`, p. ex. `2`): el full de la sala és a 2× i el motor el mostra a
  la meitat. La geometria, els scripts i els personatges continuen en píxels de sala; com que el canvas es pinta a la
  resolució de la pantalla, el detall de l'art es veu tot.
- personatges més densos (`artScale` al `.character.json`, p. ex. `2`): el full és a 2× i el motor el mostra a
  1/artScale, per sobre de l'escala de perspectiva. `feet`, `collider`, `walkToPoint` i `talkPoint` continuen en
  unitats del fotograma a 1× (`characterFeet.characterArtScale`); el shader de perspectiva compta només la part de
  perspectiva de l'escala, i l'editor de personatges treballa també a 1×.
- en entrar a una sala s'alliberen els fulls de les altres (textura, JSON i animacions; `room/releaseRoomSheets.ts`),
  perquè la memòria de la GPU no creixi sala rere sala (al mòbil, si no, el joc acaba perdent el context WebGL);
  `__BENNE_HOOKS__.goToRoom(id)` i `roomSheets()` per provar-ho.
- fulls de sala en pàgines: si un full no hi cap en 4096×4096 (el màxim segur als mòbils), ve com a `<sala>.png`,
  `<sala>-2.png`... (`meta.pages` al JSON i `page` a cada fotograma); el motor carrega les imatges i, en crear la
  sala, en fa una sola textura de diverses fonts (`room/roomSheetPages.ts`).

`adapters/benne/patches/motor-benne.patch` els recull tots: és la diferència entre aquest motor i el Benne
d'on surt (`BENNE_BASE` a `adapters/benne/motor-paths.ts`). **Cada cop que es toca el motor**, refés-lo amb
`npm run benne:pegat` (des de `games/<joc>/`): baixa aquell Benne, fa el pegat i comprova que, aplicat, dona
exactament aquesta carpeta. Per actualitzar el motor a un Benne nou, `npm run benne:create -- --from <benne> --motor`
el copia i hi aplica el pegat; on no entri net, cal resoldre-ho a mà, i després posar la versió nova a
`BENNE_BASE` i tornar a fer `benne:pegat`.
