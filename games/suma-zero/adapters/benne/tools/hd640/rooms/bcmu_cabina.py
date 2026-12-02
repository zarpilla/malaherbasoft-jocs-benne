"""La cabina d'un ascensor del BCMU amb les portes obertes (tasca 385 de Suma Zero), al dibuix pla.

Es pinta damunt del forat de les portes (x0, y0)-(x1, y1), amb y1 el terra: les parets de la cabina en perspectiva
(el fons, els dos costats, el sostre amb el llum i el terra) i, a cada banda, el cantell de la fulla, que s'ha amagat
dins el muntant. Tot amb llum pròpia (la de la cabina), no la de la sala.
"""


def cabina(cv, x0, y0, x1, y1, paret, barana, terra, fulla, llum=(255, 230, 176), lvl=3.6):
    w, h = x1 - x0, y1 - y0
    sx, st, sf = max(4, round(w * 0.17)), max(4, round(h * 0.06)), max(5, round(h * 0.09))
    bx0, bx1, by0, by1 = x0 + sx, x1 - sx, y0 + st, y1 - sf
    yb = round(by1 - (by1 - by0) * 0.36)                                  # la barana
    plafons = [bx0 + round((bx1 - bx0) * k / 3) for k in (1, 2)]
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if x < bx0 or x > bx1:
                t = (x - x0) / sx if x < bx0 else (x1 - x) / sx
                top, bot = y0 + st * t, y1 - sf * t
                costat = -0.9 if x < bx0 else -1.4
                if y < top:
                    cv.put(x, y, paret, lvl - 1.6, lit=0)
                elif y > bot:
                    cv.put(x, y, terra, lvl - 0.6 + (0.4 if (x + y) % 6 == 0 else 0), lit=0)
                elif abs(y - (yb + (y1 - sf * t - by1) * 0.5)) < 1:
                    cv.put(x, y, barana, lvl + 0.4 + costat, lit=0)
                else:
                    cv.put(x, y, paret, lvl + costat, lit=0)
            elif y < by0:
                centre = abs(x - (x0 + x1) / 2) < w * 0.22 and y >= y0 + 1 and y <= by0 - 2
                cv.put(x, y, paret, lvl + 2.4 if centre else lvl - 1.4, lit=0)
            elif y > by1:
                cv.put(x, y, terra, lvl - 0.2 + (0.4 if (x + y) % 6 == 0 else 0), lit=0)
            else:
                v = lvl + 0.4 - (y - by0) / max(1, by1 - by0) * 0.9           # més clar a dalt, prop del llum
                if x in plafons or y == by0:
                    v -= 1.1
                if y == yb:
                    cv.put(x, y, barana, lvl + 1.6, lit=0)
                    continue
                if y == yb + 1:
                    v -= 1.3
                cv.put(x, y, paret, v, lit=0)
    # les arestes de la cabina
    cv.hline(bx0, bx1, by1 + 1, terra, lvl - 1.6, lit=0)
    r = max(8, w // 3)                                                   # (que no surti per damunt del marc)
    cv.glow((x0 + x1) // 2, by0 + r // 2, r, llum, 0.35)
    # les fulles, amagades al muntant: només se'n veu el cantell
    for fx in (x0, x0 + 1, x1 - 1, x1):
        cv.vline(fx, y0, y1, fulla, 3.4 if fx in (x0, x1) else 4.6, lit=0)
