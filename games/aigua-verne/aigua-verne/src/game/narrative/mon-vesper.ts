// GENERAT per adapters/benne/sync.ts. No l'editis aquí.
/**
 * «Història», a la portada: què és el món de Vesper, joc per joc, i de què volen parlar els jocs de Mala Herba Soft. Surt igual a tots els jocs
 * d'aquest món. El text és a game/mon.json (joc.ts en fa el mon.generated.json), còpia de resclosa/textos/mon.json: si canvia, s'ha de canviar a tots.
 *
 * És HTML damunt del joc, i no una GUI de Benne: són massa línies per a la lletra de píxels, i així es pot fer córrer i llegir amb un lector.
 * Es copia a `src/game/narrative/` amb `npm run benne:sync`. No l'editis allà: edita `adapters/benne/runtime/`.
 */
import textos from './mon.generated.json';
import { narrative } from './narrative';

type Part = { titol: string; joc?: string; text: string[] };
/** Els jocs que ja es poden jugar des de la web. (L'Orbital Aqua, quan s'hi enllaci: vegeu jocs.ts del web.) */
const OBERTS = ['aigua-verne', 'resclosa-90', 'vesper'];
const JOC = 'aigua-verne';

const ESTIL = `
#historia{position:fixed;inset:0;z-index:8000;background:#060a14fa;color:#e6dcb6;overflow-y:auto;touch-action:pan-y;box-sizing:border-box;cursor:auto;
padding:0 max(6vw,env(safe-area-inset-right)) 12vh max(6vw,env(safe-area-inset-left));font:400 clamp(16px,2.3vh,22px)/1.55 system-ui,sans-serif}
#historia :is(h2,h3,button,a){font-family:ui-monospace,"Courier New",monospace;font-weight:700}
#historia header{position:sticky;top:0;z-index:1;display:flex;justify-content:space-between;align-items:center;gap:1em;padding:max(3vh,12px) 0 max(3vh,18px);background:linear-gradient(#060a14 75%,#060a1400)}
#historia h2{margin:0;font-size:clamp(20px,4.2vh,38px);line-height:1.1;color:#cfe0f5}
#historia button{background:#0b1020;color:#e6dcb6;border:2px solid #2a4470;padding:.35em .8em;font-size:clamp(15px,2.4vh,22px);cursor:pointer}
#historia>div{max-width:64ch}
#historia h3{margin:1.8em 0 .4em;font-size:1.2em;line-height:1.2;color:#ff9a32}
#historia h3 small{margin-left:.4em;font-size:.75em;font-weight:400;color:#7ea6d8}
#historia p{margin:0 0 .75em;text-wrap:pretty}
#historia a{color:#7ec0f0;cursor:pointer}
#historia button:is(:hover,:focus-visible){background:#e6dcb6;color:#0b1020;outline:0}
#historia a:is(:hover,:focus-visible){color:#ff9a32;outline:0}`;

/** Obre la pàgina, damunt de la portada. */
export function obreHistoria() {
  if (document.getElementById('historia')) return;
  const idioma = narrative.i18n.locale;
  const T = textos[idioma === 'ca' ? 'ca' : 'en'];
  const fes = <K extends keyof HTMLElementTagNameMap>(q: K, text = '', ...dins: Node[]) => {
    const e = document.createElement(q);
    e.append(text, ...dins);
    return e;
  };
  const titol = fes('h2', T.titol), tanca = fes('button', T.torna), cos = fes('div'), pag = fes('section', '', fes('header', '', titol, tanca), cos);
  pag.id = 'historia';
  titol.id = 'h-titol';
  tanca.type = 'button';
  pag.setAttribute('role', 'dialog');
  pag.setAttribute('aria-modal', 'true');
  pag.setAttribute('aria-labelledby', titol.id);
  for (const p of T.parts as Part[]) {
    const art = fes('article');
    if (p.titol) {
      const h = fes('h3', p.titol);
      if (p.joc === JOC) h.append(' ', fes('small', T.ara));
      art.append(h);
    }
    art.append(...p.text.map((x) => fes('p', x.replace('Terra-2', 'Terra-\u20602'))));
    if (p.joc && p.joc !== JOC && OBERTS.includes(p.joc)) {
      const a = fes('a', T.juga);
      a.href = `https://malaherbasoft.cat/${p.joc}/?lang=${idioma}`;
      a.target = '_blank';
      a.rel = 'noopener';
      a.setAttribute('aria-label', `${T.juga}: ${p.titol}`);
      art.append(a);
    }
    cos.append(art);
  }
  const surt = () => {
    removeEventListener('keydown', tecles, true);
    pag.remove();
  };
  // mentre es llegeix, Esc tanca i les fletxes (i W, S) fan córrer el text; ni les tecles ni els clics no arriben al joc
  const tecles = (ev: KeyboardEvent) => {
    ev.stopImmediatePropagation();
    if (ev.code === 'Escape') {
      ev.preventDefault();
      surt();
      return;
    }
    const d = ({ ArrowDown: 0.15, KeyS: 0.15, ArrowUp: -0.15, KeyW: -0.15, PageDown: 0.85, PageUp: -0.85 } as Record<string, number>)[ev.code];
    if (d && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      ev.preventDefault();
      pag.scrollBy({ top: d * pag.clientHeight });
    }
  };
  addEventListener('keydown', tecles, true);
  for (const q of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'mousemove', 'touchstart', 'touchmove', 'touchend', 'click', 'contextmenu', 'wheel'])
    pag.addEventListener(q, (ev) => ev.stopPropagation(), { passive: true });
  tanca.addEventListener('click', surt);
  pag.prepend(fes('style', ESTIL));
  document.body.append(pag);
  tanca.focus({ preventScroll: true });
}
