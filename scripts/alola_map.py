"""
Carte d'Alola en une seule image, avec le contour exact de chaque lieu, à partir des captures « Localisation … USUL »
de Poképédia (Ultra-Soleil/Ultra-Lune). Chaque capture est un APNG à deux images : le lieu est entouré de jaune sur
l'une d'elles (clignotement). Pour chaque île (taille de capture) :
- carte de base = médiane de toutes les images de toutes les captures ;
- zone d'un lieu = plus grande tache de pixels différents de la base (sous le bandeau de l'île), contour rempli
  puis simplifié en polygone.
Comme dans le jeu : vue d'ensemble d'Alola (écran du haut, chaque île cliquable : contour jaune de l'île surlignée,
lien `link` vers sa carte) puis une carte par île (écran du bas). Sorties au format des cartes de Pokéarth :
data/maps/registered/alola.{webp,json} (vue d'ensemble) et alola-<île>.{webp,json}.

Outil de développement (Python 3, Pillow, numpy, opencv-python-headless) ; résultat versionné.
Usage : python3 scripts/alola_map.py (après npm run maps, qui télécharge les captures dans .cache/maps).
"""
import hashlib, json, os, re, unicodedata
import cv2, numpy as np
from PIL import Image

ROOT = os.getcwd()
OUT = f'{ROOT}/data/maps/registered/alola'
TOP = 192  # hauteur de l'écran du haut (vue d'ensemble), retiré
HEAD = 20  # bandeau du nom de l'île, conservé dans l'image mais pas dans les zones
# Taille de capture → île (deux tailles pour Poni : mêmes écrans)
ISLANDS = {(320, 397): 'Mele-Mele', (320, 405): 'Akala', (320, 410): 'Poni', (320, 389): 'Poni', (320, 415): 'Ula-Ula'}
SOURCE = 'Poképédia (www.pokepedia.fr), captures USUL'


def slug(s):
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'(^-|-$)', '', re.sub(r'[^a-z0-9]+', '-', s))


def blob(diff, name, fill=False):
    """Plus grande tache (contour rempli) → polygone simplifié, ou None."""
    diff = cv2.morphologyEx(diff, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    cnts, _ = cv2.findContours(diff, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts:
        print('  sans surlignage :', name)
        return None
    c = max(cnts, key=cv2.contourArea)
    if cv2.contourArea(c) < 6:
        print('  zone trop petite :', name)
        return None
    return cv2.approxPolyDP(c, 1.5 if fill else 0.8, True).reshape(-1, 2)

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

areas = {}  # île → zones
panels = {}  # île → écran de l'île (sous l'écran du haut)
tops = {}  # île → médiane de l'écran du haut (île surlignée en jaune)
all_tops = []
for size, names in sorted(groups.items(), key=lambda kv: -len(kv[1])):
    island = ISLANDS[size]
    data = {n: frames(n) for n in names}
    stack = np.stack([f for fs in data.values() for f in fs])
    base = np.median(stack, axis=0).astype(np.int16)
    all_tops.append(stack[:, :TOP])
    tops.setdefault(island, base[:TOP])
    panels.setdefault(island, base[TOP:])
    h = size[1]
    for n, fs in data.items():
        diff = np.zeros((h, size[0]), np.uint8)
        for f in fs:
            diff |= (np.abs(f - base).max(2) > 48).astype(np.uint8)
        diff[: TOP + HEAD] = 0
        c = blob(diff, n)
        if c is None:
            continue
        place = re.sub(r'^Localisation_|_USUL\.png$', '', n).replace('_', ' ')
        areas.setdefault(island, []).append(dict(title=place, shape='poly', coords=[int(v) for x, y in c for v in (x, y - TOP)]))

for island, panel in panels.items():
    key = slug(island)
    Image.fromarray(panel.astype(np.uint8)).save(f'{OUT}-{key}.webp', lossless=True)
    json.dump(dict(source=SOURCE, width=panel.shape[1], height=panel.shape[0], areas=areas[island]), open(f'{OUT}-{key}.json', 'w'), ensure_ascii=False)
    print(f'{island} : {len(areas[island])} zones')

# Vue d'ensemble : écran du haut sans surlignage (médiane de toutes les captures) ; chaque île = contour jaune
overview = np.median(np.concatenate(all_tops), axis=0).astype(np.int16)
links = []
for island, top in tops.items():
    # Contour jaune de l'île (les nuages, qui bougent d'une capture à l'autre, sont ignorés)
    yellow = (top[:, :, 0] > 180) & (top[:, :, 1] > 170) & (top[:, :, 2] < 110)
    diff = ((np.abs(top - overview).max(2) > 48) & yellow).astype(np.uint8)
    diff = cv2.dilate(diff, np.ones((5, 5), np.uint8))
    c = blob(diff, island, fill=True)
    if c is not None:
        links.append(dict(title=island, link=slug(island), shape='poly', coords=[int(v) for p in c for v in p]))
Image.fromarray(overview.astype(np.uint8)).save(f'{OUT}.webp', lossless=True)
json.dump(dict(source=SOURCE, width=overview.shape[1], height=overview.shape[0], areas=links), open(f'{OUT}.json', 'w'), ensure_ascii=False)
print(f'Vue d’ensemble : {len(links)} îles')
