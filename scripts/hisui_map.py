"""
Carte de Hisui (Légendes Arceus) et contour des zones, à partir des captures « Localisation … LPA » de Poképédia :
chaque capture entoure la zone d'un trait vert. Carte de base = médiane des captures ; zone = pixels plus verts que la
base, anneau refermé (fermeture morphologique, sinon enveloppe convexe) puis rempli et simplifié en polygone.
Rusti-Cité (sans capture à cette échelle) et les trois lacs : dessinés sur la carte, relevés à la main.
Sortie au format des cartes de Pokéarth : data/maps/registered/hisui.{webp,json}.

Outil de développement (Python 3, Pillow, numpy, opencv-python-headless) ; résultat versionné.
Usage : python3 scripts/hisui_map.py (après npm run maps, qui télécharge les captures dans .cache/maps).
"""
import hashlib, json, os
import cv2, numpy as np
from PIL import Image

ROOT = os.getcwd()
OUT = f'{ROOT}/data/maps/registered/hisui'
inv = json.load(open(f'{ROOT}/.cache/maps/inventory.json'))
names = [i['name'] for i in inv if i['name'].endswith('_LPA.png') and (i['width'], i['height']) == (800, 450)]
ims = {n: np.asarray(Image.open(f'{ROOT}/.cache/maps/' + hashlib.sha1(n.encode()).hexdigest()).convert('RGB')).astype(np.int16) for n in names}
base = np.median(np.stack(list(ims.values())), axis=0)
areas = []
for n, im in ims.items():
    d = im - base
    m = ((d[:, :, 1] > 25) & (d[:, :, 1] > d[:, :, 0] + 5)).astype(np.uint8)
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    m = np.zeros_like(m)
    cv2.drawContours(m, [c for c in cnts if cv2.contourArea(c) > 20], -1, 1, -1)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    c = max(cnts, key=cv2.contourArea)
    # Trait resté ouvert (anneau non refermé) : enveloppe convexe
    hull = cv2.convexHull(c)
    if cv2.contourArea(c) < 0.5 * cv2.contourArea(hull):
        c = hull
    poly = cv2.approxPolyDP(c, 2, True).reshape(-1, 2)
    title = n[len('Localisation_') : -len('_LPA.png')].replace('_', ' ')
    areas.append(dict(title=title, shape='poly', coords=[int(v) for p in poly for v in p]))
    print(title, len(poly), cv2.contourArea(c))
areas.append(dict(title='Rusti-Cité', shape='rect', coords=[205, 212, 290, 300]))
# Les trois lacs, dessinés sur la carte (relevés à la main) : Vérité (Plaines Obsidiennes), Courage (Marais Carmin),
# Savoir (cratère des Terres Immaculées)
areas.append(dict(title='Lac Vérité', shape='rect', coords=[196, 300, 238, 330]))
areas.append(dict(title='Lac Courage', shape='rect', coords=[551, 234, 588, 256]))
areas.append(dict(title='Lac Savoir', shape='rect', coords=[282, 26, 312, 42]))
Image.fromarray(base.astype(np.uint8)).save(OUT + '.webp', quality=90)
json.dump(dict(source='Poképédia (www.pokepedia.fr), captures LPA', width=800, height=450, areas=areas), open(OUT + '.json', 'w'), ensure_ascii=False)
