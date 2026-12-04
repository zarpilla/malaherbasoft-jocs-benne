"""Rètols petits que es llegeixen: escrits a la mida de la pantalla, un cop dibuixada la sala, seguint el pendent de la
paret (projectar la textura d'una lletra de 5 px la fa malbé)."""
from hd.pix import Canvas
from hd.rooms.comu import _width, text, text_width


def retol(cv, cam, s, C, d=(1, 0, 0), col=(30, 30, 40), fons=None, marge=3, alt=8, dy=0):
    """Escriu `s` centrat al punt del món `C`, en una superfície que va en la direcció horitzontal `d` (unitària).
    `fons`: el color d'una placa a sota (amb `marge` als costats i `alt` píxels d'alçada)."""
    u, v, _ = cam.projecta(C)
    a, b = (cam.projecta(tuple(C[i] + k * d[i] for i in range(3))) for k in (-20, 20))
    m = (b[1] - a[1]) / (b[0] - a[0] or 1)
    w = text_width(s)
    x0 = round(u - w / 2)
    if fons:
        # (la placa, com a mínim de l'amplada del text en català: en un altre idioma tapa el mateix)
        wp = max(w, _width(s))
        xp = round(u - wp / 2)
        for x in range(-marge, wp + marge):
            for y in range(alt + 1):
                cv.flat(xp + x, round(v - alt / 2 + (x - wp / 2) * m) + y + dy, fons)
    t = Canvas(w + 4, 14, transparent=True)
    text(t, s, 0, 4, None, 0, flat=(255, 255, 255))
    P = t.img.load()
    ys = [y for y in range(14) for x in range(w + 4) if P[x, y][3]]
    top, h = min(ys), max(ys) - min(ys) + 1
    for x in range(w + 4):
        oy = round(v - alt / 2 + (x - w / 2) * m) + round((alt + 1 - h) / 2) + dy
        for y in range(14):
            if P[x, y][3] and 0 <= x0 + x < cv.w and 0 <= oy + y - top < cv.h:
                cv.flat(x0 + x, oy + y - top, col)
