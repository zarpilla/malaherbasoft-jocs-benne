"""Rètols petits que es llegeixen i portes obertes.

Els rètols s'escriuen a la mida de la pantalla, seguint el pendent de la paret (projectar la textura d'una lletra de
5 px la fa malbé). S'han de posar just després de la paret: el que hi ha davant es dibuixa després i els tapa."""
from hd640.rooms.gavina_passadis_pla_comu import text, text_w


class _Net:
    """Un llenç petit que només apunta els píxels pintats (el que necessita `text`)."""

    def __init__(self):
        self.px = set()

    def put(self, x, y, *_):
        self.px.add((x, y))


def retol(e, s, C, d=(1, 0, 0), col=(30, 30, 40), fons=None, marge=3, alt=None, petit=False, llum=1.0, dy=0):
    """Escriu `s` centrat al punt del món `C`, en una superfície que va en la direcció horitzontal `d` (unitària).
    `fons`: el color d'una placa a sota (`marge` píxels als costats, `alt` d'alçada). `petit`: la lletra de 3×5.
    `llum`: multiplica els colors (una paret a les fosques)."""
    cv, cam = e.cv, e.cam
    u, v, _ = cam.projecta(C)
    a, b = (cam.projecta(tuple(C[i] + k * d[i] for i in range(3))) for k in (-20, 20))
    m = (b[1] - a[1]) / (b[0] - a[0] or 1)
    col, fons = (tuple(round(c * llum) for c in k) if k else None for k in (col, fons))
    w = text_w(s, small=petit)
    h = 5 if petit else 7
    x0 = round(u - w / 2)
    n = _Net()
    text(n, 0, 0, s, None, 0, small=petit)
    if petit:                                              # la lletra de 3×5 no porta accents
        for i, ch in enumerate(s):
            x = text_w(s[:i + 1], small=True) - 3
            n.px |= {(x + 1, -2), (x + 2, -3)} if ch in 'ÉÍÓÚ' else {(x + 1, -2), (x, -3)} if ch in 'ÀÈÒ' else \
                {(x + 1, 5), (x, 6)} if ch == 'Ç' else set()
    dalt = min(y for _, y in n.px)
    alt = alt or h + 4 - dalt

    def y0(x):
        return round(v + (x - w / 2) * m) + dy
    if fons:
        fosc = tuple(round(c * 0.6) for c in fons)
        for x in range(-marge, w + marge):
            for y in range(alt):
                vora = y in (0, alt - 1) or x in (-marge, w + marge - 1)
                cv.flat(x0 + x, y0(x) - alt // 2 + y, fosc if vora else fons)
    for x, y in n.px:
        cv.flat(x0 + x, y0(x) - alt // 2 + (alt - h + (-dalt + 1) // 2) // 2 + y + (1 if dalt < 0 else 0), col)


def porta_oberta(e, A, B, y1, dins, y0=0.0, fosc=0.35, ramp=None, lvl=2.0, obre=0.8, frontissa=0,
                 fons=((4, 3, 6), (10, 8, 12), (18, 14, 18), (26, 20, 24))):
    """Una porta oberta cap endins: el forat fosc del marc A–B (x, z del terra), fins a y1, i la fulla girada, pegada al
    brancal `frontissa` (0: A, 1: B). `dins`: el vector (x, z) unitari cap a l'altra banda. `fons`: els colors de dins. `lvl`: el nivell de la fulla, que fa taulons."""
    import math
    (ax, az), (bx, bz) = A, B
    w = math.hypot(bx - ax, bz - az)
    e.quad('porta_oberta', (ax, y1, az), (bx, y1, bz), (bx, y0, bz), (ax, y0, az),
           ramp=list(fons),
           lvl=lambda s, t, P: fosc + 1.2 * max(0.0, t / (y1 - y0) - 0.7))
    hx, hz = (bx, bz) if frontissa else (ax, az)
    ox, oz = (ax - bx, az - bz) if frontissa else (bx - ax, bz - az)
    ox, oz = ox / w, oz / w
    c, s_ = math.cos(obre * math.pi / 2), math.sin(obre * math.pi / 2)
    fx, fz = hx + w * (ox * c + dins[0] * s_), hz + w * (oz * c + dins[1] * s_)
    if ramp:
        def taulons(s, t, P):
            return lvl - (1.1 if s % 13 < 1 else 0) - (0.7 if 12 < t < 16 or y1 - y0 - 22 < t < y1 - y0 - 18 else 0)
        # la fulla és a l'altra banda de la paret: només se'n veu el tros que cau dins del forat
        forat = {i for i, o in enumerate(e.amo) if e.ids[o] == 'porta_oberta'}
        abans, amo = e.cv.img.copy(), list(e.amo)
        e.quad('porta_oberta', (hx, y1 - 1, hz), (fx, y1 - 1, fz), (fx, y0, fz), (hx, y0, hz), ramp=ramp, lvl=taulons,
               dues_cares=True)
        P, Q, W = e.cv.img.load(), abans.load(), e.cv.w
        for i, o in enumerate(amo):
            if i not in forat and e.amo[i] != o:
                e.amo[i] = o
                P[i % W, i // W] = Q[i % W, i // W]
