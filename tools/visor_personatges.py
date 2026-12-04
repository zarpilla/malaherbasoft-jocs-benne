"""Visor dels personatges de tots els jocs: un HTML sol, amb els fulls incrustats, que els anima com al joc.

    python3 tools/visor_personatges.py [sortida.html]        (per defecte, .cache/personatges.html)

Es pot triar el joc, què fan (quiets com al joc, caminar, parlar, el gest, el pes, parpellejar...), la vista, la roba, la mida
i la velocitat. Llegeix els fulls generats (`src/game/assets/images/characters/`, fora del git): si n'hi falta algun, fer
abans `npm run benne:sync -w <joc>`. Les opcions van a l'adreça (#j=ferro-9&a=PesA...), per tornar-hi o passar-la.
"""
import base64
import glob
import json
import os
import sys

ARREL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JOCS = ['ferro-9', 'suma-zero', 'ni-un-ou', 'aigua-verne', 'ultima-arrel', 'conjura-avet']


def dades():
    out = {}
    for g in JOCS:
        base = f'{ARREL}/games/{g}/{g}/src/game'
        for f in sorted(glob.glob(f'{base}/assets/images/characters/*/*.json')):
            n = os.path.basename(f)[:-5]
            if n != os.path.basename(os.path.dirname(f)):
                continue
            cj = f'{base}/characters/{n}/{n}.character.json'
            if not os.path.exists(cj):
                continue
            d, c = json.load(open(f)), json.load(open(cj))
            if not d['meta'].get('frameTags'):
                continue
            fr = d['frames']
            fr = list(fr.values()) if isinstance(fr, dict) else fr
            with open(f[:-5] + '.png', 'rb') as png:
                img = 'data:image/png;base64,' + base64.b64encode(png.read()).decode()
            out.setdefault(g, {})[n] = dict(
                img=img,
                fr=[[x['frame'][k] for k in 'xywh'] + [x.get('duration', 100)] for x in fr],
                t={t['name']: [t['from'], t['to']] for t in d['meta']['frameTags']},
                ms={k: v['frameDuration'] for k, v in c.get('animations', {}).items() if 'frameDuration' in v},
                idle=c.get('idleActions', []), v=c.get('walkSpeed', 100))
    return out


HTML = '''<!doctype html><html lang="ca"><meta charset="utf-8"><title>Personatges</title><style>
body{margin:0;background:#586068;color:#fff;font:14px system-ui}
header{position:sticky;top:0;z-index:2;background:#23272d;padding:10px 14px;display:flex;gap:14px;flex-wrap:wrap;align-items:center}
select,button{font:inherit;padding:4px 8px}main{display:flex;flex-wrap:wrap;gap:10px;padding:14px;align-items:flex-end}
figure{margin:0;background:#0002;border-radius:6px;padding:6px;text-align:center}canvas{image-rendering:pixelated;display:block}
figcaption small{opacity:.75}main.fosc figure{background:#14171c}main.guies canvas{background:repeating-linear-gradient(90deg,#0000 0 calc(var(--z)*1px - 1px),#fff2 0 calc(var(--z)*1px))}
</style><header>
<label>Joc <select id=j></select></label>
<label>Fa <select id=a><option value=quiet>quiet (com al joc)</option><option value=Walk>camina</option><option value=Talk>parla</option>
<option value=Posa>el gest</option><option value=PesA>pes a una cama</option><option value=PesB>pes a l'altra</option>
<option value=PesC>d'una cama a l'altra</option><option value=Gira>es gira</option><option value=Blink>parpelleja</option>
<option value=Look>mira</option><option value=Agafa>agafa</option><option value=Fa>allarga el braç</option></select></label>
<label>Vista <select id=d><option value=D>de cara</option><option value=DL>3/4</option><option value=L>perfil</option>
<option value=UL>3/4 d'esquena</option><option value=U>d'esquena</option></select></label>
<label>Roba <select id=r></select></label>
<label>Mida <select id=z><option>2<option selected>3<option>4<option>6</select>×</label>
<label>Velocitat <select id=s><option value=.25>¼<option value=.5>½<option value=1 selected>1</select></label>
<label><input type=checkbox id=f> fons fosc</label><label><input type=checkbox id=q> quadrícula</label>
</header><main id=m></main><script>
const X=__DADES__,$=i=>document.getElementById(i);let P=[];
for(const g in X)$('j').add(new Option(g,g));const h=new URLSearchParams(location.hash.slice(1));
for(const k of 'jadrzs')if(h.get(k))$(k).value=h.get(k);
function robes(){const s=new Set(['']);for(const c of Object.values(X[$('j').value]))for(const t in c.t){const m=t.match(/^(.*)Idle[LDU]+$/);if(m)s.add(m[1])}
 const v=$('r').value;$('r').innerHTML='';for(const x of s)$('r').add(new Option(x||'normal',x));$('r').value=s.has(v)?v:''}
const rnd=([a,b])=>(a+Math.random()*(b-a))*1000;
function munta(){location.hash=new URLSearchParams([...'jadrzs'].map(k=>[k,$(k).value]));const z=+$('z').value;
 $('m').className=($('f').checked?'fosc ':'')+($('q').checked?'guies':'');$('m').style.setProperty('--z',z);$('m').innerHTML='';P=[];
 for(const [n,c] of Object.entries(X[$('j').value])){const o=$('r').value,d=$('d').value,a=$('a').value,d2=d=='DL'?'D':d=='UL'?'U':d;
  const tria=b=>[o+b+d,b+d,o+b+d2,b+d2].find(t=>c.t[t]);const idle=tria('Idle'),tag=a=='quiet'?idle:tria(a);
  const [,,w,hh]=c.fr[0];const cv=document.createElement('canvas');cv.width=w;cv.height=hh;cv.style.width=w*z+'px';
  const fig=document.createElement('figure');fig.append(cv);const cap=document.createElement('figcaption');cap.innerHTML='<b>'+n+'</b><br><small></small>';
  fig.append(cap);$('m').append(fig);const im=new Image;im.src=c.img;
  P.push({c,cv,im,idle,tag,q:a=='quiet',cap:cap.querySelector('small'),ara:tag||idle,i:0,t:0,next:c.idle.map(x=>x.after*1000||0).map((x,k)=>x+rnd(c.idle[k].every)),rel:0});
  if(!tag)cap.querySelector('small').textContent='no en té'}}
let last=performance.now();
function tick(n){const dt=Math.min(100,n-last)*+$('s').value;last=n;
 for(const p of P){if(!p.ara||!p.im.complete)continue;const c=p.c;p.rel+=dt;p.t+=dt;let [x,y]=c.t[p.ara];const dur=()=>c.ms[p.ara]??c.fr[x+p.i][4];
  while(p.t>=dur()){p.t-=dur();p.i++;if(x+p.i>y){p.i=0;if(p.q&&p.ara!=p.idle){p.ara=p.idle;[x,y]=c.t[p.ara]}}}
  if(p.q&&p.ara==p.idle)for(let k=0;k<c.idle.length;k++)if(p.rel>=p.next[k]){p.next[k]=p.rel+rnd(c.idle[k].every);
   const t=p.idle.replace(/Idle(?=[LDU]+$)/,c.idle[k].animation);if(c.t[t]){p.ara=t;p.i=0;p.t=0;[x,y]=c.t[t];break}}
  if(p.tag)p.cap.textContent=p.ara;const f=c.fr[x+p.i],g=p.cv.getContext('2d');g.clearRect(0,0,f[2],f[3]);g.drawImage(p.im,f[0],f[1],f[2],f[3],0,0,f[2],f[3])}
 requestAnimationFrame(tick)}
for(const k of 'adrzsfq')$(k).onchange=munta;$('j').onchange=()=>{robes();munta()};robes();munta();requestAnimationFrame(tick)
</script></html>'''


if __name__ == '__main__':
    sortida = sys.argv[1] if len(sys.argv) > 1 else f'{ARREL}/.cache/personatges.html'
    os.makedirs(os.path.dirname(os.path.abspath(sortida)), exist_ok=True)
    d = dades()
    with open(sortida, 'w') as f:
        f.write(HTML.replace('__DADES__', json.dumps(d)))
    print(sortida, {g: len(v) for g, v in d.items()})
