# Pokédex — notes pour Claude Code

Le cahier des charges complet est dans [`CAHIER_DES_CHARGES.md`](./CAHIER_DES_CHARGES.md) : le relire avant chaque étape.
On avance étape par étape (section 8), en faisant valider chaque étape par l'utilisateur avant la suivante.

## État d'avancement
- [x] Étape 1 — Fondations (Vite/React/TS, PWA, design Liquid Glass, 4 Balls SVG + animations, onglets, déploiement)
- [x] Étape 2 — Pipeline de données (PokéAPI → JSON compacts, images WebP, rapport des manques)
- [x] Étape 3 — Pokédex (liste virtualisée, recherche, filtres, tris)
- [ ] Étape 4 — Fiche Pokémon
- [ ] Étape 5 — Types
- [ ] Étape 6 — Team Builder
- [ ] Étape 7 — Analyse d'équipe, import/export Showdown
- [ ] Étape 8 — Suivi de capture, comparateur, favoris, index
- [ ] Étape 9 — Réglages, sauvegarde, hors ligne complet, finitions

## Règles du projet
- Interface 100 % en français ; nom anglais en secondaire (classe `.en`). **Aucun émoji** dans l'UI.
- Confidentialité : aucune requête vers un domaine tiers à l'exécution. Données perso dans IndexedDB (Dexie, `src/db/db.ts`).
- Design : variables centralisées dans `src/styles/tokens.css`. Surfaces de verre via la classe globale `.glass`.
  Rouge Pokédex (`--accent`) avec parcimonie, jamais en aplat. Couleurs de type : `--type-<id>`.
- Styles des composants en CSS modules (`*.module.css`). `global.css` est importé en premier dans `main.tsx`.
- Cibles tactiles ≥ 44 px, zones sûres via `--safe-*`, respect de `prefers-reduced-motion`.
- Fond noir ; rappels du design des Pokédex (jeux et anime) : en-tête en verre rouge à découpe en escalier,
  objectif bleu + 3 voyants, écran à coin coupé avec bouton rouge (cri) sur la fiche.
- Animations : `PokedexSplash` (lancement à froid : un Pokédex en 3D entre, s'allume, son capot s'ouvre et la caméra plonge dans l'écran),
  `useBallTransition()` (Ball plein écran qui se ferme puis se rouvre : changement d'onglet, ouverture d'équipe),
  `BallLoader` (chargement). Choix de Ball via `pickBall()` (aléatoire, jamais deux fois la même).
- Balls : catalogue dans `src/components/balls/catalog.tsx` (28 Balls : série principale et GS Ball ; pas de Balls de Hisui, à la demande de l'utilisateur). Un seul dessin par Ball, en coordonnées
  200x200 ; les marquages peuvent déborder du cercle pour remplir l'écran en mode plein écran.
  Contrôle visuel en dev : `#/dev/ball/<kind>`.
- Barre d'onglets : lentille de verre déplaçable du doigt pour changer d'onglet, voyant sous l'onglet actif.
- Ambiance « appareil Pokédex » (classes globales) : `.hud` (repères d'angle sur un panneau `.glass`),
  `.readout` (libellé d'affichage en chasse fixe), `.led` (voyant, `data-color` blue/green), `.display` (écran intégré),
  grille et faisceau de balayage (`.app-scan`, traverse tout l'écran — l'utilisateur y tient) en fond, titres d'écran `PageTitle` (« Module 02 »…), jauges segmentées.
- Fusionner dans `main` à la fin de chaque étape validée (demande de l'utilisateur).
- Mises à jour PWA : `src/state/update.tsx` (mode « prompt » : vérification au retour au premier plan et toutes les
  30 min ; installation silencieuse si trouvée pendant l'ouverture, sinon bandeau `UpdateToast` ; bouton dans Réglages).
  Monter `version` dans package.json à chaque étape (affichée dans Réglages).
- Routage par hash (`HashRouter`) pour GitHub Pages ; base `/pokedex/` (variable `BASE_PATH`).

## Données (étape 2)
- Sources figées dans `data/source.json` (commits PokeAPI/pokeapi et PokeAPI/sprites).
- `scripts/build-data.ts` → `public/data/` : `core.json` (chargé au démarrage : jeux, Pokédex, types et tables
  d'efficacité par génération, natures, espèces, Pokémon, formes, évolutions), `moves.json`, `abilities.json`,
  `items.json`, `locations.json`, et à la demande `learnsets/<jeu>.json`, `encounters/<version>.json`, `flavor/<n>.json`.
- `scripts/build-images.ts` → `public/img/{thumb,art,shiny}/<idPokémon>.webp` + `public/data/images.json`.
- `public/data` et `public/img` sont générés (non versionnés) ; la CI les reconstruit (avec cache).
- Rapport des manques : `data/REPORT.md` (versionné) et `public/data/report.json` (affiché dans Réglages).
- Corrections manuelles : `data/overrides/*.json` (voir le README du dossier). Ne jamais inventer de donnée.
- Les DLC n'ont pas leurs propres attaques/descriptions dans PokéAPI : utiliser celles du jeu parent (`parent`).
- Côté appli : `src/data/schema.ts` (types), `src/data/store.tsx` (`useData`, `loadData`, `imageUrl`),
  `src/data/logic.ts` (types par génération, efficacité).
- Pas encore traités (étape 4) : sprites propres à chaque jeu, sprites animés, cris, formes cosmétiques (Zarbi…).

## Liste du Pokédex (étape 3)
- Logique pure et testée : `src/data/filter.ts` (`buildEntries`, `applyFilters`, tris), `src/data/games.ts`
  (`gameContext` : génération, Pokédex et DLC du jeu, disponibilité des Méga/Gigamax/Primo), `src/lib/search.ts`
  (recherche FR/EN/numéro, tolérance aux fautes en second passage).
- Une entrée = une variété (`pokemon`) ; formes par défaut affichées sous le nom de l'espèce.
- État conservé entre la liste et les fiches : `src/state/listState.tsx` (filtres, tri, défilement, ordre affiché).
- Données à la demande : `src/data/hooks.ts` (`useGameContext`, `useEntries`, `useLearnsets`, `useMoveLearners`).
- Panneaux : composant générique `src/components/ui/Sheet.tsx` (sélecteur de jeu, filtres, tri).
- Virtualisation : `@tanstack/react-virtual` (`useWindowVirtualizer`), lignes de hauteur fixe.
- Filtres « capturé » et « favoris » : à ajouter à l'étape 8 (suivi de capture, favoris).
- Fiche : `src/pages/PokemonPage.tsx` (route `/pokemon/:id`), à compléter à l'étape 4.

## Commandes
- `npm run data` — génère données + images (à lancer avant `dev`/`build` sur une copie neuve)
- `npm run dev` — serveur de dev
- `npm test` — tests (Vitest)
- `npm run build` — vérification TypeScript + build de production
- `node scripts/gen-icons.mjs` — régénère les icônes PWA (utilise Playwright)
