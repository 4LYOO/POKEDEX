"""
Carte de Hoenn d'Omega Rubis / Alpha Saphir et contour de chaque lieu (grottes et monts compris, que la carte de
Rubis/Saphir/Émeraude de Pokéarth ne dessine pas), à partir des captures « Localisation … ROSA » (320 × 210) de
Poképédia : carte de base = médiane de toutes les images (GIF animés compris). Le lieu est désigné en rouge vif :
soit recoloré en entier (routes, chenaux, grandes villes : la zone est ce contour), soit pointé par un petit curseur
(la zone est le carré vert ou rouge du lieu, dessiné sur la carte, que désigne la pointe du curseur). Sortie au format des cartes de Pokéarth :
data/maps/registered/hoenn-rosa.{webp,json}. Outil de développement (Pillow, numpy, OpenCV) ; résultat versionné.
Usage : python3 scripts/oras_map.py (captures dans .cache/maps).
"""
import hashlib, json, os, re
import cv2, numpy as np
from PIL import Image

ROOT = os.getcwd()
OUT = f'{ROOT}/data/maps/registered/hoenn-rosa'
inv = json.load(open(f'{ROOT}/.cache/maps/inventory.json'))
names = [i['name'] for i in inv if re.search(r'_ROSA\.(png|gif)$', i['name']) and (i['width'], i['height']) == (320, 210)]


def frames(name):
    f = f'{ROOT}/.cache/maps/' + hashlib.sha1(name.encode()).hexdigest()
    if not os.path.exists(f):
        return []
    im = Image.open(f)
    out = []
    for k in range(min(getattr(im, 'n_frames', 1), 8)):
        im.seek(k)
        out.append(np.asarray(im.convert('RGB')).astype(np.int16))
    return out


data = {n: fr for n in names if (fr := frames(n))}
base = np.median(np.stack([f for fs in data.values() for f in fs]), axis=0)
# Carrés des lieux dessinés sur la carte (vert : grottes, monts… ; rouge : villes)
R, G, B = base[..., 0], base[..., 1], base[..., 2]
markers = []
for m in (((G > 150) & (R < 90) & (B < 90)), ((R > 200) & (G < 140) & (B > 80) & (B < 170))):
    n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8))
    markers += [st[i][:4].tolist() for i in range(1, n) if st[i][4] >= 6]
in_base = (R > 230) & (G < 80) & (B < 100)


def poly_of(mask):
    mask = cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    cnts, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    c = max(cnts, key=cv2.contourArea) if cnts else None
    return None if c is None or cv2.contourArea(c) < 4 else cv2.approxPolyDP(c, 0.8, True).reshape(-1, 2)


areas = []
for n, fs in data.items():
    title = re.sub(r'^Localisation_|_ROSA\.(png|gif)$', '', n).replace('_', ' ')
    # Curseur rouge vif (retiré de la différence) ; reste : le lieu qui clignote (route, carré)
    red = np.zeros(fs[0].shape[:2], bool)
    rest = np.zeros(fs[0].shape[:2], bool)
    for f in fs:
        cur = (f[..., 0] > 230) & (f[..., 1] < 80) & (f[..., 2] < 100) & ~in_base
        red |= cur
        near_cursor = cv2.dilate(cur.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
        rest |= (np.abs(f - base).max(2) > 48) & ~near_cursor
    # Rouge vif étendu (plus que le curseur, ~40 pixels par image) : c'est le lieu lui-même, recoloré (chenaux)
    per_frame = max(int(((f[..., 0] > 230) & (f[..., 1] < 80) & (f[..., 2] < 100) & ~in_base).sum()) for f in fs)
    if per_frame > 80:
        rest = red
    # Restes du curseur (fines pointes) retirés ; lieu = plus grande tache
    rest = cv2.morphologyEx(rest.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    poly = poly_of(rest)
    if poly is not None and cv2.contourArea(poly.reshape(-1, 1, 2).astype(np.float32)) < 12:
        poly = None
    if poly is not None:
        # La tache couvre le carré d'un lieu (ville, grotte) : le carré dessiné sur la carte
        zone = np.zeros(rest.shape, np.uint8)
        cv2.fillPoly(zone, [poly.reshape(-1, 1, 2).astype(np.int32)], 1)
        cover = [(zone[y:y + h, x:x + w].mean(), (x, y, w, h)) for x, y, w, h in markers]
        best = max(cover, default=(0, None))
        if best[0] >= 0.5 and zone.sum() < 3 * best[1][2] * best[1][3]:
            x, y, w, h = best[1]
            poly = np.array([[x, y], [x + w, y], [x + w, y + h], [x, y + h]])
    if poly is None and red.sum() > 5:
        # Pointe du curseur (point le plus bas) → carré du lieu qu'elle désigne
        ys, xs = np.where(red)
        tx, ty = int(xs[np.argmax(ys)]), int(ys.max())
        dist = lambda m: max(m[0] - tx, 0, tx - m[0] - m[2]) + max(m[1] - ty, 0, ty - m[1] - m[3])
        near = sorted(markers, key=dist)
        if near and dist(near[0]) <= 4:
            x, y, w, h = near[0]
            poly = np.array([[x, y], [x + w, y], [x + w, y + h], [x, y + h]])
    count = int(red.sum())
    if poly is None:
        print('  non placé :', title, count)
        continue
    areas.append(dict(title=title, shape='poly', coords=[int(v) for p in poly for v in p]))
Image.fromarray(base.astype(np.uint8)).save(OUT + '.webp', lossless=True)
json.dump(dict(source='Poképédia (www.pokepedia.fr), captures ROSA', width=320, height=210, areas=areas), open(OUT + '.json', 'w'), ensure_ascii=False)
print(f'Hoenn (ROSA) : {len(areas)} zones sur {len(data)} captures')
