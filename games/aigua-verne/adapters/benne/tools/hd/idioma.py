"""
L'idioma del text pintat a l'art (rètols, pancartes, pantalles, etiquetes).

L'art es dibuixa en català. Per a l'anglès, draw_placeholders.py torna a dibuixar la sala en un procés a part amb
`AV_IDIOMA=en` (vegeu `art_en.py`): comu.text() i comu.text_width() hi passen cada cadena per `t()`, i el que canvia
respecte del català va a les variants `<etiqueta>_en` dels props, que el runtime posa en anglès (applyLocalizedArt).

Les claus són les cadenes tal com es pinten (majúscules, i un tros per línia quan el rètol en fa més d'una). El que no
és aquí es queda igual en tots els idiomes: noms propis (FERRUM, AQUA, CANTIMPLORA, la matrícula T2-0447), xifres,
i els rètols petits que no aporten res al joc (etiquetes de bidons, els panys T/O...): en català donen un toc exòtic.
"""
import os

IDIOMA = os.environ.get('AV_IDIOMA', 'ca')

# Català → anglès. Els noms han de quadrar amb game/locales/en (Verne Corp., Verne Water, Bank of Vesper...).
# Cap clau d'una sola lletra: qtext (ferrum_comu.py) pinta lletra a lletra.
EN = {
    # Verne i el banc
    'AIGUA VERNE': 'VERNE WATER',
    'AIGUA VESPER': 'VESPER WATER',
    'VERNE S.A.': 'VERNE CORP.',
    'VERNE SA': 'VERNE CORP',
    'CONTRACTA': 'HIRING',
    'FELICITATS': 'CONGRATS,',
    'MOSCA!': 'FLY!',
    'BANC DE VESPER': 'BANK OF VESPER',
    'BANC DE': 'BANK OF',
    # la subhasta (palau_salo)
    "GRAN SUBHASTA DE L'AIGUA": 'GREAT WATER AUCTION',
    "DEU ANYS D'AIGUA DE VESPER": "TEN YEARS OF VESPER'S WATER",
    'LLINDAR DEL BANC': "BANK'S THRESHOLD",
    'PER POC': 'BARELY',
    # el palau
    'GALERIA': 'GALLERY',
    'SALÓ': 'HALL',
    'DARRERS': 'LAST',
    'NOMÉS PERSONAL DE SERVEI': 'STAFF ONLY',
    'MOLL DE CÀRREGA': 'LOADING DOCK',
    'AIGUA - NOMÉS PISCINES': 'WATER - POOLS ONLY',
    'SERVEI': 'SERVICE',
    'SOMRIU': 'SMILE',
    'ET VEU': 'WE SEE YOU',
    "VÀLVULES D'EMERGÈNCIA": 'EMERGENCY VALVES',
    'PARLA': 'TALK',
    'RESERVA': 'RESERVE',
    'TANCAT': 'CLOSED',
    'OBERT': 'OPEN',
    'A. VERNE I DIVIDEND': 'A. VERNE AND DIVIDEND',
    # Ferrum
    'VAGA': 'STRIKE',
    'SINDICAT MINER': "MINERS' UNION",
    'LA MINA ES NOSTRA': 'THE MINE IS OURS',
    'MINA 3': 'MINE 3',
    'QUI NO TREBALLA NO BEU': 'NO WORK, NO WATER',
    'QUI NO BEU NO TREBALLA': 'NO WATER, NO WORK',
    'TORNS AIGUA': 'WATER ROTA',
    'FESTA MAJOR': 'FOUNDRY',
    'DE LA FONERIA': 'CARNIVAL',
    # Terra-2, la Cantimplora, Aqua i Verdant
    'PALAU': 'PALACE',
    'GRANJA': 'FARM',
    'FEINES': 'JOBS',
    'LLAVORS': 'SEEDS',
    'PER SI DE CAS': 'JUST IN CASE',
    'PER SI': 'JUST IN',
    'DE CAS.': 'CASE.',
    'PER QUAN TORNIN': 'FOR THEIR RETURN',
    'LLANÇADORA': 'SHUTTLE',
    'DIJOUS · 7H': 'THURSDAY 7AM',
}

# Rètols de diverses línies on l'anglès canvia l'ordre de les paraules (vegeu `linies`).
EN_LINIES = {
    ('RESERVA', 'PRIVADA'): ('PRIVATE', 'RESERVE'),
    ('VAGA', 'GENERAL'): ('GENERAL', 'STRIKE'),
    ('LA', 'FONERIA', 'ES', 'NOSTRA'): ('THE', 'FOUNDRY', 'IS', 'OURS'),
    ('PA I', 'AIGUA'): ('BREAD', 'WATER'),
    ('EXECUCIÓ', 'DEL BANC'): ('BANK', 'SEIZES'),            # (FORECLOSES no hi cap)
}

# Les cadenes que s'han pintat (per a `art_en.py --llista` i per saber si una sala té text per traduir).
VISTES = set()


def t(s, pinta=True):
    """`s` en l'idioma de l'art. `pinta`: és text que es pinta (i no només se'n mesura l'amplada)."""
    if pinta:
        VISTES.add(s)
    if IDIOMA == 'en':
        return EN.get(s, s)
    return s


def linies(*ca):
    """Les línies d'un rètol (en català) → les mateixes en l'idioma de l'art (una tupla, en l'ordre en què es pinten)."""
    VISTES.update(ca)
    if IDIOMA == 'en':
        return EN_LINIES.get(ca, ca)
    return ca


def te_traduccio(s):
    return s in EN or any(s in k for k in EN_LINIES)
