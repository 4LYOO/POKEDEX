"""
Carte d'Alola en une seule image, avec le contour exact de chaque lieu, à partir des captures « Localisation … USUL »
de Poképédia (Ultra-Soleil/Ultra-Lune). Chaque capture est un APNG à deux images : le lieu est entouré de jaune sur
l'une d'elles (clignotement). Pour chaque île (taille de capture) :
- carte de base = médiane de toutes les images de toutes les captures ;
- zone d'un lieu = plus grande tache de pixels différents de la base (sous le bandeau de l'île), contour rempli
  puis simplifié en polygone.
Les quatre écrans d'île (320 px de large, sous l'écran du haut de 192 px) sont assemblés en 2 × 2 : Mele-Mele, Akala /
Poni, Ula-Ula. Sortie au format des cartes de Pokéarth : data/maps/registered/alola.{webp,json}.

Outil de développement (Python 3, Pillow, numpy, opencv-python-headless) ; résultat versionné.
Usage : python3 scripts/alola_map.py (après npm run maps, qui télécharge les captures dans .cache/maps).
"""
import hashlib, json, os, re
import cv2, numpy as np
from PIL import Image

ROOT = os.getcwd()
OUT = f'{ROOT}/data/maps/registered/alola'
TOP = 192  # hauteur de l'écran du haut (vue d'ensemble), retiré
HEAD = 20  # bandeau du nom de l'île, conservé dans l'image mais pas dans les zones
# Taille de capture → île et case de la grille (colonne, ligne). Deux tailles pour Poni (mêmes écrans).
ISLANDS = {(320, 397): ('Mele-Mele', 0, 0), (320, 405): ('Akala', 1, 0), (320, 410): ('Poni', 0, 1), (320, 389): ('Poni', 0, 1), (320, 415): ('Ula-Ula', 1, 1)}
CELL_W, CELL_H = 320, 223

inv = json.load(open(f'{ROOT}/.cache/maps/inventory.json'))


def frames(name):
    im = Image.open(f'{ROOT}/.cache/maps/' + hashlib.sha1(name.encode()).hexdigest())
    out = []
    for k in range(getattr(im, 'n_frames', 1)):
        im.seek(k)
        out.append(np.asarray(im.convert('RGB')).astype(np.int16))
    return out


groups = {}
for i in inv:
    if i['name'].endswith('_USUL.png') and (i['width'], i['height']) in ISLANDS:
        groups.setdefault((i['width'], i['height']), []).append(i['name'])

canvas = None
areas = []
panels = {}
for size, names in sorted(groups.items(), key=lambda kv: -len(kv[1])):
    island, col, row = ISLANDS[size]
    data = {n: frames(n) for n in names}
    base = np.median(np.stack([f for fs in data.values() for f in fs]), axis=0).astype(np.int16)
    if island not in panels:
        panels[island] = (base[TOP:], col, row)
    h = size[1]
    for n, fs in data.items():
        diff = np.zeros((h, size[0]), np.uint8)
        for f in fs:
            diff |= (np.abs(f - base).max(2) > 48).astype(np.uint8)
        diff[: TOP + HEAD] = 0
        diff = cv2.morphologyEx(diff, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
        cnts, _ = cv2.findContours(diff, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if not cnts:
            print('  sans surlignage :', n)
            continue
        c = max(cnts, key=cv2.contourArea)
        if cv2.contourArea(c) < 6:
            print('  zone trop petite :', n)
            continue
        poly = cv2.approxPolyDP(c, 0.8, True).reshape(-1, 2)
        place = re.sub(r'^Localisation_|_USUL\.png$', '', n).replace('_', ' ')
        coords = [int(v) for x, y in poly for v in (x + col * CELL_W, y - TOP + row * CELL_H)]
        areas.append(dict(title=place, shape='poly', coords=coords))

W, H = CELL_W * 2, CELL_H * 2
img = np.zeros((H, W, 3), np.uint8)
for island, (panel, col, row) in panels.items():
    # Écrans moins hauts : dernière ligne répétée (dégradé de la mer continu)
    ph = min(panel.shape[0], CELL_H)
    full = np.concatenate([panel[:ph], np.repeat(panel[ph - 1 : ph], CELL_H - ph, axis=0)])
    img[row * CELL_H : (row + 1) * CELL_H, col * CELL_W : (col + 1) * CELL_W] = full
Image.fromarray(img).save(OUT + '.webp', lossless=True)
json.dump(dict(source='Poképédia (www.pokepedia.fr), captures USUL', width=W, height=H, areas=areas), open(OUT + '.json', 'w'), ensure_ascii=False)
print(f'Alola : {len(areas)} zones, {W}×{H}')
