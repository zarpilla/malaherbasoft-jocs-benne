// Creat per adapters/benne (benne-content.ts): els botons de la portada.
import { game, saves } from '@benne/script';
import { guis } from '@game';
import { gui, continua, comenca, carrega, version } from './portada.ids';
import { AUTOSAVE } from '../../narrative/narrative';
import { startFromCover } from '../../narrative/narrative.script';
import { pantallaCompleta } from '../../narrative/pantalla';

/** Les posicions del diàleg «Carrega» (load-menu.gui.ts); la desada automàtica no hi surt. */
const SLOTS = 5

// «Continua» carrega la partida que es desa sola a cada sala; només surt si n'hi ha una. «Carrega», només si hi ha
// alguna partida a les posicions del diàleg (tasca 669).
function syncBotons() {
  continua.visible = saves.get(AUTOSAVE) != null
  carrega.visible = Array.from({ length: SLOTS }, (_, i) => saves.get(i)).some((s) => s != null)
}

// Al mòbil, cada botó torna a posar la pantalla completa si se n'ha sortit (narrative/pantalla.ts).
continua.onClick(() => {
  pantallaCompleta()
  saves.load(AUTOSAVE)
})
comenca.onClick(() => {
  pantallaCompleta()
  startFromCover()
})
carrega.onClick(() => {
  pantallaCompleta()
  guis.loadMenu.show()
})

gui.onBuilt(() => {
  version.text = `v${game.version}`
  syncBotons()
})
gui.onShow(() => syncBotons())

// Afegit per adapters/benne/idioma.ts: el botó «Idioma», que obre la pantalla d'idiomes (el text el posa narrative.ts, `pintaGui`).
import { idioma } from './portada.ids'
import { obreIdiomes } from '../../narrative/narrative'

idioma.onClick(() => obreIdiomes('portada'))

// Afegit per adapters/benne/historia.ts: el botó «Història» (el món de Vesper).
import { historia } from './portada.ids'
import { obreHistoria } from '../../narrative/mon-vesper'

historia.onClick(() => obreHistoria())
