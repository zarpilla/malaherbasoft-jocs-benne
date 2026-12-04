// Fet per adapters/benne/idioma.ts a cada `benne:sync`: no l'editis aquí.
// La pantalla d'idiomes: un botó per idioma (l'actual, destacat) i «Torna» (on s'havia obert: la portada o Opcions).
import { gui, back } from './idiomes.ids'
import { botoIdioma, pintaIdiomes, tancaIdiomes, triaIdioma } from '../../narrative/narrative'

gui.onBuilt(() => pintaIdiomes())
gui.onShow(() => pintaIdiomes())

for (const c of Object.values(gui.controls)) {
  const b = botoIdioma(c.id)
  if (b) c.onClick(() => triaIdioma(b[0]))
}

back.onClick(() => tancaIdiomes())
