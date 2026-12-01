"""
Zones manquantes des cartes de Pokéarth (villes, grottes… sans <area> : Verchamps, Grotte Granite…), reportées depuis
les captures « Localisation … » de Poképédia :
- captures d'un même jeu et d'une même taille : carte de base = médiane de toutes les images (APNG/GIF compris) ;
- zone d'un lieu = plus grande tache différente de la base (contour rempli → polygone) ;
- passage capture → carte de Pokéarth : transformation affine estimée (RANSAC) sur les centres des lieux présents
  à la fois dans les captures et dans les zones de Pokéarth (villes, routes).
Sortie : data/maps/pokearth/<région>-extra.json (même format que les zones de Pokéarth, titres en français), lue par
scripts/build-maps.ts. Outil de développement (Python 3, Pillow, numpy, opencv-python-headless) ; résultat versionné.
Usage : python3 scripts/extra_zones.py (après npm run maps -- --captures).
"""
import hashlib, json, os, re, unicodedata
import cv2, numpy as np
from PIL import Image

ROOT = os.getcwd()
inv = json.load(open(f'{ROOT}/.cache/maps/inventory.json'))


def norm(s):
    s = unicodedata.normalize('NFD', s)
    return re.sub(r'[^a-z0-9]', '', ''.join(c for c in s if unicodedata.category(c) != 'Mn').lower())


# Région Pokéarth → groupe de captures (Kanto de HGSS : Caverne Azurée ; Unys : Amaillide). Écartés après contrôle
# (écart médian > 5 px) : Hoenn, captures d'ORAS (voir scripts/oras_map.py) comme de RSE, Johto (captures OAC mêlant Johto et Kanto), Sinnoh
# (Verchamps : carré de la ville relevé sur la carte, PE_ADD dans build-maps) (regex sur le nom, taille) et jeu dont les lieux servent de noms
CONFIG = [
    dict(region='kanto', map='Kanto', game='heartgold-soulsilver', pattern=r'_HGSS\.(png|gif)$', size=(192, 145)),
    dict(region='unova', map='Unys', game='black-2-white-2', pattern=r'_N2B2\.(png|gif)$', size=(256, 168)),
]


def frames(name):
    f = f'{ROOT}/.cache/maps/' + hashlib.sha1(name.encode()).hexdigest()
    if not os.path.exists(f):
        return None
    im = Image.open(f)
    out = []
    for k in range(min(getattr(im, 'n_frames', 1), 8)):
        im.seek(k)
        out.append(np.asarray(im.convert('RGB')).astype(np.int16))
    return out


def blob(mask):
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    cnts, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts:
        return None
    c = max(cnts, key=cv2.contourArea)
    return c if cv2.contourArea(c) >= 4 else None


def place_of(name):
    base = re.sub(r'^Localisation_', '', name).rsplit('.', 1)[0]
    base = re.sub(r'_(ROSA|HGSS|OAC|N2B2|NB)$', '', base).replace('_', ' ').replace('Village Myokara', 'Myokara')
    return re.sub(r'\s*\([^)]*\)$', '', base)


for conf in CONFIG:
    pe = json.load(open(f"{ROOT}/data/maps/pokearth/{conf['region']}.json"))
    world = json.load(open(f"{ROOT}/data/world/{conf['game']}.json"))['places']
    byname = {norm(re.sub(r'\s*\([^)]*\)$', '', p['name'])): p for p in world}
    byen = {norm(re.sub(r'\s*\([^)]*\)$', '', p['en'])): p for p in world if p.get('en')}
    # Centres (en pixels de l'image de Pokéarth) des zones déjà rattachées dans data/maps/<jeu>.json
    pe_center = {}
    gm = json.load(open(f"{ROOT}/data/maps/{conf['game']}.json"))['maps']
    m0 = next(m for m in gm if m['region'] == conf['map'])
    # (sans les zones ajoutées par une exécution précédente de cet outil)
    prev_file = f"{ROOT}/data/maps/pokearth/{conf['region']}-extra.json"
    prev = {norm(a['title']) for a in json.load(open(prev_file))['areas']} if os.path.exists(prev_file) else set()
    names_by_id = {p['id']: norm(p['name']) for p in world}
    for z in m0['zones']:
        if z.get('link') or names_by_id.get(z['id']) in prev:
            continue
        x, y, w, h = z['box']
        pe_center.setdefault(z['id'], []).append(((x + w / 2) * m0['w'], (y + h / 2) * m0['h']))
    names = [i['name'] for i in inv if re.search(conf['pattern'], i['name']) and (i['width'], i['height']) == conf['size'] and 'anim' not in i['name']]
    data = {}
    for n in names:
        fr = frames(n)
        p = byname.get(norm(place_of(n)))
        if fr and p:
            data[n] = (p, fr)
    if len(data) < 8:
        print(conf['region'], ': trop peu de captures', len(data))
        continue
    base = np.median(np.stack([f for _, fs in data.values() for f in fs]), axis=0)
    zones = {}
    for n, (p, fs) in data.items():
        mask = np.zeros(fs[0].shape[:2], np.uint8)
        for f in fs:
            mask |= (np.abs(f - base).max(2) > 48).astype(np.uint8)
        c = blob(mask)
        if c is not None:
            zones[p['id']] = (p, c)
    # Transformation capture → Pokéarth à partir des lieux communs (un centre par lieu)
    src, dst = [], []
    for pid, (p, c) in zones.items():
        if pid in pe_center and len(pe_center[pid]) == 1:
            x, y, w, h = cv2.boundingRect(c)
            src.append((x + w / 2, y + h / 2))
            dst.append(pe_center[pid][0])
    if len(src) < 4:
        print(conf['region'], ': trop peu de repères', len(src))
        continue
    M, inl = cv2.estimateAffine2D(np.float32(src), np.float32(dst), method=cv2.RANSAC, ransacReprojThreshold=4)
    if M is None:
        print(conf['region'], ': transformation introuvable')
        continue
    err = np.abs(cv2.transform(np.float32(src).reshape(-1, 1, 2), M).reshape(-1, 2) - np.float32(dst)).max(1)
    print(f"{conf['region']} : {len(zones)} zones, {len(src)} repères, {int(inl.sum())} retenus, échelle {M[0,0]:.3f} {M[1,1]:.3f}, écart médian {np.median(err):.1f} px")
    areas = []
    for pid, (p, c) in zones.items():
        if pid in pe_center:
            continue  # déjà dessiné par Pokéarth
        pts = cv2.transform(c.reshape(-1, 1, 2).astype(np.float32), M).reshape(-1, 2)
        poly = cv2.approxPolyDP(pts.reshape(-1, 1, 2).astype(np.float32), 0.8, True).reshape(-1, 2)
        if len(poly) < 3:
            continue
        areas.append(dict(title=p['name'], shape='poly', coords=[int(round(v)) for pt in poly for v in pt]))
    json.dump(dict(source='Poképédia (captures « Localisation »), reportées sur la carte de Pokéarth', areas=areas), open(f"{ROOT}/data/maps/pokearth/{conf['region']}-extra.json", 'w'), ensure_ascii=False)
    print('   ajoutées :', ', '.join(a['title'] for a in areas))
