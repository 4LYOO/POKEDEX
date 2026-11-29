# Pokédex — notes pour Claude Code

Le cahier des charges complet est dans [`CAHIER_DES_CHARGES.md`](./CAHIER_DES_CHARGES.md) : le relire avant chaque étape.
On avance étape par étape (section 8), en faisant valider chaque étape par l'utilisateur avant la suivante.

## État d'avancement
- [x] Étape 1 — Fondations (Vite/React/TS, PWA, design Liquid Glass, 4 Balls SVG + animations, onglets, déploiement)
- [ ] Étape 2 — Pipeline de données
- [ ] Étape 3 — Pokédex (liste virtualisée, recherche, filtres, tris)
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
- Animations Ball : `SplashScreen` (lancement à froid), `useBallTransition()` (changement d'onglet, ouverture d'équipe),
  `BallLoader` (chargement). Choix de Ball via `pickBall()` (jamais deux fois la même).
- Routage par hash (`HashRouter`) pour GitHub Pages ; base `/pokedex/` (variable `BASE_PATH`).

## Commandes
- `npm run dev` — serveur de dev
- `npm test` — tests (Vitest)
- `npm run build` — vérification TypeScript + build de production
- `node scripts/gen-icons.mjs` — régénère les icônes PWA (utilise Playwright)
