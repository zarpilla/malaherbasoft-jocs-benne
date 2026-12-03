import { game } from '@benne/script';
import { guis } from '@game';
import { gui, load, resume, save, settingsBtn, historial, pista, quit } from './game-menu.ids';
import { sayHint, quitAfterSaving, quitOrConfirm } from '../../narrative/narrative.script';
import { showHistory } from '../../narrative/narrative';

resume.onClick(() => gui.hide())

settingsBtn.onClick(() => {
  guis.settingsMenu.show()
  gui.hide()
})

save.onClick(() => {
  guis.saveMenu.show()
  gui.hide()
})

load.onClick(() => {
  guis.loadMenu.show()
  gui.hide()
})

// Afegit per adapters/benne (benne-content.ts): l'historial de línies i demanar una pista.
historial.onClick(() => {
  gui.hide()
  showHistory()
})

pista.onClick(() => {
  gui.hide()
  sayHint()
})

// «Surt»: a l'escriptori tanca l'aplicació; al navegador torna a l'arrel del web (els jocs viuen a malaherbasoft.cat/<joc>/).
// En dos clics: el primer pregunta «Segur? Surt» (tasca 671).
quit.onClick(() => {
  quitOrConfirm(quit, () => {
    // Abans de marxar, desa on és la partida: «Continua» hi torna (tasca 108). Amb el menú tancat, el joc no és aturat.
    gui.hide()
    quitAfterSaving(() => {
      if (game.isDesktop) game.quit()
      else window.location.href = '/'
    })
  })
})
