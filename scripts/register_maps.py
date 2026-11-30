"""
Place les lieux sur les cartes complètes d'Écarlate/Violet, Épée/Bouclier… à partir des captures « Localisation » de
Poképédia : chaque capture est retrouvée dans la carte complète par appariement de points SIFT (OpenCV), puis son
centre (là où le jeu place le curseur du lieu) donne la position du lieu.

Outil de développement (Python 3 + opencv-python-headless + numpy), résultat versionné dans data/maps/registered/.
Usage : python3 scripts/register_maps.py <code> <carte1.webp> [<carte2.png> …] <sortie.json>
Si data/maps/registered/cursor-<code>.png existe (Épée/Bouclier), le lieu est la pointe du curseur rouge
retrouvé dans la capture (et non son centre).
"""
import hashlib, json, os, re, sys, unicodedata
import cv2, numpy as np

ROOT = os.getcwd()
code, bases, out = sys.argv[1], sys.argv[2:-1], sys.argv[-1]
inv = json.load(open(f'{ROOT}/.cache/maps/inventory.json'))
imgs = [i for i in inv if re.search(rf'_{re.escape(code)}\.(png|jpg)$', i['name']) and 'anim' not in i['name']]

CUR = f'{ROOT}/data/maps/registered/cursor-{code}'
cursor = None
if os.path.exists(CUR + '.png'):
    cursor = (cv2.imread(CUR + '.png'), cv2.imread(CUR + '-mask.png', cv2.IMREAD_GRAYSCALE), json.load(open(CUR + '.json'))['tip'])


def find_cursor(im):
    """Position de la pointe du curseur (modèle masqué, corrélation normalisée)."""
    tpl, m, tip = cursor
    r = cv2.matchTemplate(im, tpl, cv2.TM_CCORR_NORMED, mask=m)
    r = np.nan_to_num(r, nan=0, posinf=0, neginf=0)
    _, score, _, (x, y) = cv2.minMaxLoc(r)
    return (x + tip[0], y + tip[1], score)


sift = cv2.SIFT_create(nfeatures=6000)
base_data = []
for b in bases:
    im = cv2.imread(b, cv2.IMREAD_COLOR)
    kp, des = sift.detectAndCompute(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), None)
    base_data.append((b, im.shape[:2], kp, des))
flann = cv2.FlannBasedMatcher(dict(algorithm=1, trees=5), dict(checks=64))


def ui_mask(h, w):
    """Masque de l'interface des captures : barre d'outils à gauche, zoom, curseur et nom du lieu au centre."""
    m = np.full((h, w), 255, np.uint8)
    m[:, : int(w * 0.07)] = 0
    m[: int(h * 0.1), : int(w * 0.22)] = 0
    m[int(h * 0.9):, :] = 0
    cv2.circle(m, (w // 2, h // 2), int(h * 0.18), 0, -1)
    m[int(h * 0.45) : int(h * 0.66), int(w * 0.25) : int(w * 0.75)] = 0
    return m


def slug(s):
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'(^-|-$)', '', re.sub(r'[^a-z0-9]+', '-', s))


results = []
for i in imgs:
    f = f"{ROOT}/.cache/maps/" + hashlib.sha1(i['name'].encode()).hexdigest()
    if not os.path.exists(f):
        continue
    im = cv2.imdecode(np.frombuffer(open(f, 'rb').read(), np.uint8), cv2.IMREAD_COLOR)
    if im is None:
        continue
    h, w = im.shape[:2]
    mask = ui_mask(h, w)
    px, py = w / 2, h / 2
    if cursor:
        mask = np.full((h, w), 255, np.uint8)
        mask[int(h * 0.94):, :] = 0  # barre de commandes
        px, py, score = find_cursor(im)
        if score < 0.9:
            print('  curseur introuvable :', i['name'], round(score, 3))
            continue
        cv2.circle(mask, (int(px), int(py)), 70, 0, -1)
    kp, des = sift.detectAndCompute(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), mask)
    if des is None or len(des) < 20:
        continue
    best = None
    for bi, (bname, (bh, bw), bkp, bdes) in enumerate(base_data):
        m = flann.knnMatch(des, bdes, k=2)
        good = [x for x, y in (p for p in m if len(p) == 2) if x.distance < 0.75 * y.distance]
        if len(good) < 10:
            continue
        pa = np.float32([kp[g.queryIdx].pt for g in good])
        pb = np.float32([bkp[g.trainIdx].pt for g in good])
        M, inl = cv2.estimateAffinePartial2D(pa, pb, method=cv2.RANSAC, ransacReprojThreshold=6)
        if M is None:
            continue
        k = int(inl.sum())
        rot = abs(np.degrees(np.arctan2(M[1, 0], M[0, 0])))
        if rot > 3:
            continue
        cx, cy = M @ np.array([px, py, 1.0])
        if not (0 <= cx < bw and 0 <= cy < bh):
            continue
        if not best or k > best['inliers']:
            best = dict(base=bi, inliers=k, x=float(cx / bw), y=float(cy / bh), scale=float(np.hypot(M[0, 0], M[1, 0])))
    place = re.sub(r'\s+' + re.escape(code) + r'$', '', i['name'][len('Localisation_'):].rsplit('.', 1)[0].replace('_', ' '))
    if best and best['inliers'] >= 20:
        results.append(dict(place=place, slug=slug(place), **best))
    else:
        print('  non placé :', place, best and best['inliers'])
json.dump(dict(code=code, bases=[os.path.basename(b) for b in bases], zones=results), open(out, 'w'), ensure_ascii=False)
print(f'{code} : {len(results)}/{len(imgs)} captures placées')
