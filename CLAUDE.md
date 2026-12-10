# Pokédex — notes pour Claude Code

Le cahier des charges complet est dans [`CAHIER_DES_CHARGES.md`](./CAHIER_DES_CHARGES.md) : le relire avant chaque étape.
On avance étape par étape (section 8), en faisant valider chaque étape par l'utilisateur avant la suivante.

## État d'avancement
- [x] Étape 1 — Fondations (Vite/React/TS, PWA, design Liquid Glass, 4 Balls SVG + animations, onglets, déploiement)
- [x] Étape 2 — Pipeline de données (PokéAPI → JSON compacts, images WebP, rapport des manques)
- [x] Étape 3 — Pokédex (liste virtualisée, recherche, filtres, tris)
- [x] Étape 4 — Fiche Pokémon
- [x] Étape 5 — Types
- [x] Étape 6 — Team Builder
- [x] Étape 7 — Analyse d'équipe, import/export Showdown
- [x] Étape 8 — Suivi de capture, comparateur, favoris, index
- [x] Étape 9 — Réglages, sauvegarde, hors ligne complet, finitions
- [x] Détails 1 — barre réductible, onglet Champions, Types dans Plus, lieux des jeux récents (0.10.0)
- [x] Détails 2 — Champions compétitif : team builder guidé, tier lists, méta et tournois, mes stats (0.11.0)
- [x] Détails 3 — module 04.6 Pokémon autorisés, descriptions FR (Poképédia), talents des Méga récentes (0.12.0)
- [x] Détails 4 — Plus : objets des jeux, dresseurs importants, carte interactive (0.13.0)
- [x] Détails 5 — vraies cartes des jeux avec zones cliquables (0.14.0)
- [x] Détails 6 — sprites des dresseurs, cartes Gén. 1 et Soleil/Lune, vérification globale (0.15.0)
- [x] Détails 7 — cartes de Galar, Paldea et Unys (Noir 2/Blanc 2) (0.16.0)
- [x] Détails 8 — cartes précises : zones dessinées, tout lieu de la carte touchable (0.17.0)
- [x] Détails 9 — cartes découpées comme dans les jeux (régions, DLC), vue d'ensemble d'Alola (0.18.0)
- [x] Détails 10 — tous les lieux de Paldea ; dresseurs vérifiés et rangés comme dans les jeux (0.19.0)
- [x] Vérification globale — données contrôlées contre Showdown et Poképédia, corrections, Capitaines d'Alola (0.20.0)
- [x] Cartes complétées : Verchamps, Brasswick, Route 9, carte d'ORAS avec grottes, lacs de Hisui (0.21.0)
- [x] Balls redessinées d'après les dessins officiels, finitions d'interface (0.22.0)
- [x] Sept Balls retouchées (Filet, Rapide, Scuba, Safari, Ultra, Bis, Mémoire), entrée immersive (0.23.0)
- [x] Pokédex d'ouverture plus grand et plus proche, icône graphite au symbole Pokédex (0.24.0)
- [x] Champions : règlement M-D (mise à jour de décembre 2026), changements décrits, mise à jour hebdomadaire automatique (0.25.0)
- [x] Champions : partenaires suggérés approfondis — diagnostic, critères expliqués, tris, duos, équipes de tournoi proches (0.26.0)
- [x] Champions : statistiques du règlement en vigueur tirées de toutes les équipes de tournoi (priment sur Smogon en retard), noms ♀ de Limitless (0.26.1)
- [x] Champions : données de Coup Critique — équipes publiées, sets stratégiques, points de stats, équipes proches (0.27.0)
- [x] Champions : tier list, Méta, fiche méta, accueil et Mes stats sur les tournois du règlement en vigueur (0.28.0)
- [x] Correctif : écran noir à la création d’une équipe Champions (hook appelé après un retour anticipé) (0.28.1)
- [x] Team Builder Champions : menu « … » par équipe (renommer, dupliquer, supprimer avec annulation) (0.28.2)

## Règles du projet
- Interface 100 % en français ; nom anglais en secondaire (classe `.en`). **Aucun émoji** dans l'UI.
  Apostrophe typographique (’) dans les textes affichés ; `cleanWikitext` la pose aussi sur les textes de Poképédia.
- Confidentialité : aucune requête vers un domaine tiers à l'exécution. Données perso dans IndexedDB (Dexie, `src/db/db.ts`).
- Design : variables centralisées dans `src/styles/tokens.css`. Surfaces de verre via la classe globale `.glass`.
  Rouge Pokédex (`--accent`) avec parcimonie, jamais en aplat. Couleurs de type : `--type-<id>`.
- Styles des composants en CSS modules (`*.module.css`). `global.css` est importé en premier dans `main.tsx`.
- Cibles tactiles ≥ 44 px, zones sûres via `--safe-*`, respect de `prefers-reduced-motion`.
- Fond noir ; rappels du design des Pokédex (jeux et anime) : en-tête en verre rouge à découpe en escalier,
  objectif bleu + 3 voyants, écran à coin coupé avec bouton rouge (cri) sur la fiche.
- Animations : `PokedexSplash` (lancement à froid : un Pokédex en 3D entre, s'allume, son capot s'ouvre avec rebond et
  secousse, l'écran intérieur s'allume en ligne cathodique et affiche son démarrage — en-tête de l'appli, nombre d'espèces,
  version, emblème qui se dessine, barre de chargement, « Prêt » — puis la caméra plonge dans l'écran ; sons synthétisés
  `playWhoosh`, `playPowerOn`, `playChime` dans `src/audio/click.ts` ; ~3,3 s, passable d'un toucher),
  `useBallTransition()` (Ball plein écran qui se ferme puis se rouvre : changement d'onglet, ouverture d'équipe),
  `BallLoader` (chargement). Choix de Ball via `pickBall()` (aléatoire, jamais deux fois la même).
- Balls : catalogue dans `src/components/balls/catalog.tsx` (28 Balls : série principale et GS Ball ; pas de Balls de Hisui, à la demande de l'utilisateur). Un seul dessin par Ball, en coordonnées
  200x200 ; les marquages peuvent déborder du cercle pour remplir l'écran en mode plein écran.
  Contrôle visuel en dev : `#/dev/ball/<kind>` (rideau plein écran) et `#/dev/ball/all` (planche de toutes les icônes).
  Bouton coloré possible (`button`, ex. Mémoire Ball). Dessins vérifiés contre les miniatures officielles de Poképédia (« Miniature <Ball> LPZA.png ») en vue de face ;
  motifs latéraux et verticaux prolongés au-delà du cercle pour le rideau.
- Barre d'onglets : lentille de verre déplaçable du doigt pour changer d'onglet, voyant sous l'onglet actif.
- Ambiance « appareil Pokédex » (classes globales) : `.hud` (repères d'angle sur un panneau `.glass`),
  `.readout` (libellé d'affichage en chasse fixe), `.led` (voyant, `data-color` blue/green), `.display` (écran intégré),
  grille et faisceau de balayage (`.app-scan`, traverse tout l'écran — l'utilisateur y tient) en fond, titres d'écran `PageTitle` (« Module 02 »…), jauges segmentées.
- Barre d'onglets : se réduit en bulle (icône Pokédex, en bas à droite) quand on descend, se rouvre en remontant,
  en haut de page, au changement de page ou au toucher (`useCollapsedOnScroll` dans `TabBar.tsx`).
- Barre d'onglets : hauteur 54 px (`--tabbar-h`). Sélecteur de jeu : Pokémon Champions à part, sous « Tous les jeux ».
- Onglets : Pokédex, Équipes, Suivi, Champions, Plus. Types et la table des types sont en tête de Plus (`/types`).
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

## Liste du Pokédex (étape 3)
- Logique pure et testée : `src/data/filter.ts` (`buildEntries`, `applyFilters`, tris), `src/data/games.ts`
  (`gameContext` : génération, Pokédex et DLC du jeu, disponibilité des Méga/Gigamax/Primo), `src/lib/search.ts`
  (recherche FR/EN/numéro, tolérance aux fautes en second passage).
- Une entrée = une variété (`pokemon`) ; formes par défaut affichées sous le nom de l'espèce.
- État conservé entre la liste et les fiches : `src/state/listState.tsx` (filtres, tri, défilement, ordre affiché).
- Données à la demande : `src/data/hooks.ts` (`useGameContext`, `useEntries`, `useLearnsets`, `useMoveLearners`).
- Panneaux : composant générique `src/components/ui/Sheet.tsx` (sélecteur de jeu, filtres, tri). Les blocs du panneau
  ont `flex-shrink: 0` (sinon un bloc à débordement masqué s'écrase à zéro sur iPhone).
- Images dans un cadre à ratio fixe : position absolue centrée (`inset: 0; margin: auto`) avec taille fixe — Safari
  calcule mal les hauteurs en % d'un élément de grille. Les boutons-cartes enveloppés doivent avoir `width: 100%`.
- Virtualisation : `@tanstack/react-virtual` (`useWindowVirtualizer`), lignes de hauteur fixe.

## Fiche Pokémon (étape 4)
- `src/pages/PokemonPage.tsx` (route `/pokemon/:id`) + sections dans `src/components/fiche/`.
- Logique testée : `src/data/fiche.ts` (stats min/max, formule Gen 1-2, défense, attaques selon le jeu via
  l'historique, catégorie par type avant la Gen 4, arbre et conditions d'évolution).
- Médias : `scripts/build-media.ts` → `public/img/v/<jeu>` (sprites par jeu), `public/img/a/<jeu>` (animations
  d'origine GIF/APNG, copiées telles quelles), `public/img/form` (formes cosmétiques), `public/audio/{latest,legacy}`
  (cris en AAC). Manifeste `public/data/media.json` ; accès via `src/data/media.ts`.
- Cache d'installation (workbox `globPatterns`) limité à l'appli, `data/*.json` et `img/thumb` : ne pas l'élargir
  (les animations APNG sont des `.png`).
- Navigation : glisser gauche/droite = Pokémon voisin (ordre de la liste), glisser depuis le bord gauche = retour,
  flèches du clavier. Zones défilantes horizontales marquées `data-noswipe`.
- Jeu « Tous les jeux » : attaques et lieux proposent un sélecteur de jeu local (plus récent par défaut).
- Jeu sélectionné : réglage `version` (ex. « silver ») choisi dans le sélecteur ; les listes (Pokédex, types,
  évolutions) affichent le sprite du jeu/de la version via `useListSprite()` + `PokemonVisual`, sinon l'artwork.

## Types (étape 5)
- `src/pages/TypesPage.tsx` : table complète (`TypeMatrix`), calculateurs défense (1-2 types) et attaque,
  choix de l'époque (Gén. I / II–V / VI+, par défaut celle du jeu sélectionné), accès à chaque type.
- `src/pages/TypeDetailPage.tsx` (route `/types/:key`) : efficacités, Pokémon et attaques du type dans le jeu
  (types d'attaque historiques via `moveInGame`, ex. Charme Normal avant la Gén. 6).
- Logique : `attackGroups` / `defenseGroups` dans `src/data/fiche.ts`.

## Team Builder (étape 6)
- Modèle `src/team/model.ts` (Team, Member, Constraints) ; stockage Dexie v2, table `teams` (`src/team/store.ts`,
  `useTeams`/`useTeam` via `dexie-react-hooks`). Membres stockés dans l'équipe (6 max).
- Règles par jeu `src/team/rules.ts` (`gameRules` : talents, objets, natures, sexe, shiny, entraînement EV / stat exp /
  AV / niveaux d'effort, Téracristal, Méga, Gigamax ; `finalStats`, `setTraining` 252/510, préréglages). Testé vs Showdown.
- Contexte d'équipe `src/team/context.ts` : sans « Pokédex régional uniquement », un Pokémon est disponible s'il a un
  learnset dans le jeu ; contraintes et clause d'espèce via `useTeamAllowed` → `applyFilters({ allowed })`.
- Pages : `TeamsPage` (classées par jeu, étiquettes, menu : renommer, dupliquer, monter/descendre, supprimer),
  `TeamPage` (6 emplacements, réglages : nom, jeu, étiquettes, contraintes), `TeamPickerPage` (réutilise `PokedexList`
  en mode `pick` dans un `ListStateProvider` séparé), `MemberPage` (éditeur, enregistrement immédiat).
- Annulation après suppression : `src/state/undo.tsx` (`useUndo()(message, annuler)`).
- Équipe « Tous les jeux » : attaques du jeu le plus récent où l'espèce figure (`learnsetKeysFor`).

## Analyse et import/export (étape 7)
- `src/team/analysis.ts` (testé) : `defenseTable` (talents d'immunité et Isograisse si le jeu a des talents, Méga),
  `offensiveCoverage` (attaques offensives aux valeurs du jeu), `teamBalance`, `suggestions` (score transparent par
  types : immunité/résistance aux faiblesses partagées, STAB sur les types non couverts, raisons affichées).
- UI : `src/components/team/Analysis.tsx` (onglets Défense, Couverture, Équilibre, Suggestions) dans `TeamPage`.
- Showdown : `src/team/showdown.ts` (noms anglais à l'export, FR ou EN à l'import, avertissements listés) +
  `ShowdownSheet` (copier / coller, import annulable).
- Sauvegarde des équipes : `src/team/backup.ts` (fichier JSON `pokedex-equipes`, l'import ajoute sans écraser).
- Objets tenables : drapeaux PokéAPI + catégories d'objets tenus (`HELD_CATEGORIES` dans build-data), car PokéAPI
  ne marque pas la plupart des objets récents.
- Attention en dev : `npm run data` supprime puis recrée `public/data` ; redémarrer `vite` ensuite.

## Suivi, comparateur, favoris, index (étape 8)
- Dexie v3 : tables `captures` (clé `jeu:espèce`, statut vu / capturé / shiny) et `favorites` (`pokemon:id`, `move:id`).
  Accès : `src/state/personal.ts` (`useCaptures(jeu | null)` — null = meilleur statut tous jeux, `setCapture`,
  `nextStatus`, `useFavorites`, `toggleFavorite`).
- Liste : bouton de statut sur chaque carte quand un jeu est choisi (vu → capturé → shiny → rien), appui long
  (`useLongPress`) → `QuickActions` (statut, favori, comparateur) ; filtres `capture` et `favorites` dans `Filters`.
- Onglet Suivi : `TrackerPage` (progression par jeu, DLC inclus) et `TrackerGamePage` (`/suivi/:jeu`, progression par
  Pokédex, filtres, grille : toucher = statut suivant, appui long = fiche).
- Comparateur : `src/state/compare.tsx` (3 max, localStorage), `ComparePage` (`/comparer`).
- Index : `src/pages/IndexPages.tsx` (`/index/attaques|talents|objets[/:id]`, qui peut l'apprendre / l'avoir), `/favoris`.
- Réglage `shinyAll` : `PokemonImage` et `useListSprite` passent en shiny partout.

## Réglages, hors ligne, sauvegarde (étape 9)
- Réglages `theme` (`dark` par défaut, `light`, `auto`) appliqué par `useThemeEffect` (`data-theme` sur `<html>`) ;
  surcharges claires dans `tokens.css` et `global.css` (préfixer par `:root[data-theme='light']` pour l'emporter sur
  les modules). Les écrans `.display` et l'écran de la fiche restent sombres.
- `defaultGame` (`last` = dernier jeu utilisé) appliqué au chargement.
- Hors ligne : `src/state/offline.ts` (paquets Artworks, Artworks shiny, sprites du jeu choisi, cris ; rangés dans
  les caches runtime du service worker `pokedex-images` / `pokedex-audio`). Tailles issues des manifestes
  (`images.json`, `media.json` → `bytes`). UI : `src/components/settings/SettingsSections.tsx`.
- Ultra-Soleil/Ultra-Lune et Let's Go n'ont que des GIF énormes : `staticExt: ['gif']` dans build-media → première
  image convertie en WebP (pas d'animation pour ces jeux).
- Sauvegarde complète : `src/state/fullBackup.ts` (format `pokedex-sauvegarde` : réglages, équipes, captures,
  favoris, comparateur ; la restauration remplace tout puis recharge).

## Champions et sources complémentaires
- `scripts/showdown.ts` : Pokémon Showdown (commit figé `showdown` dans `data/source.json`), fichiers **lus comme du
  texte** (ne jamais exécuter de code tiers). Produit `public/data/champions.json` : règlements VGC lus dans
  `config/formats.ts` (le plus récent = en vigueur ; Pokémon et objets du mod du format moins sa `banlist` ; périodes
  officielles dans `data/source.json` → `championsRegulations`, à compléter à chaque règlement), attaques / talents /
  objets modifiés (`describeChange` : chiffres, type, effet secondaire, catégories, stats décrits automatiquement ;
  comportements dans `NOTES`, relus à la main — un changement inconnu s'affiche « Fonctionnement modifié »), talents
  inédits ; ajoute aux learnsets de Champions les attaques de Showdown absentes de PokéAPI (méthode 12).
- **Mise à jour hebdomadaire** (`.github/workflows/champions-weekly.yml`, dimanche 19 h UTC, lançable à la main) :
  `scripts/weekly-champions.ts` avance le commit Showdown, `npm run data:json`, `npm run meta -- --auto` (dernier mois
  Smogon couvrant le règlement le plus récent, tournois Limitless de la période du règlement en vigueur — Limitless range
  parfois un nouveau règlement sous l'ancien code), tests, commit de `data/source.json` + `data/meta/champions.json`
  dans main puis `gh workflow run deploy.yml`. L'appli signale quand les statistiques sont d'un règlement antérieur
  (`statsLag`).
- `ChampionsPage` (`/champions`) : règlement en vigueur, règles (Flat Rules VGC), mécaniques, Pokémon, attaques, objets.
- Team Builder Champions : `training: 'sp'` (66 points, 32 par stat), niveau 50 et IV imposés (`fixedLevel`,
  `fixedIvs`), formule de Showdown (PV = base + PS + 75 ; autres = ⌊(base + PS + 20) × nature⌋), Méga sans Téracristal.
- `scripts/pkhex.ts` : lieux de DEPS, Légendes Arceus, Écarlate/Violet (+ DLC, découpés par identifiant de lieu) et
  Z-A depuis les tables `.pkl` de PKHeX (commit `pkhex`). Pas de taux ; Écarlate et Violet confondus (signalé sur la
  fiche via `encounterSource` / `encounterVersionsMerged` du rapport). Lieux et méthodes ajoutés avec des identifiants
  ≥ 100000 (lieux), ≥ 900 (méthodes), 9001 (Baron).
- Statistiques fraîches (`fresh` du format double) : toutes les équipes publiées sur Limitless des tournois du règlement en
  vigueur (≥ 16 joueurs), au format Smogon (`teamStats`, Méga d'après la gemme tenue `megaResolver`, `n` = équipes du
  Pokémon, natures sans points de stats). Tant que Smogon n'a que le règlement précédent (`statsRegulation` ≠ `fresh.regulation`),
  partenaires suggérés, menaces et vitesses s'appuient d'abord sur elles. Noms Limitless : l'`id` (« indeedee-f ») avant le
  nom affiché (« Indeedee ♀ »).
- Méta compétitive : `scripts/build-meta.ts` (`npm run meta`, après `npm run data:json`) → `data/meta/champions.json`
  (versionné, copié dans `public/data/meta/` par build-data). Sources : statistiques Smogon (mois et seuil figés dans
  `data/source.json` → `smogonStats`), tournois Limitless (API publique documentée).
- Coup Critique (à la demande de l'utilisateur) : `scripts/build-coupcritique.ts` (`npm run coupcritique`, après `npm run meta`)
  lit seulement les **pages publiques** (`/entity/teams`, `/entity/pokemons/<id>` autorisées par robots.txt ; données Next.js
  `self.__next_f`, cache `.cache/cc`, 1 requête/s) → `data/meta/coupcritique.json` : équipes du règlement en vigueur
  (sets complets, points de stats, archétypes, certifiées, favoris) et sets stratégiques des Pokémon (`tier.champions`).
  On ne garde que des données de jeu, jamais les textes des auteurs (descriptions, analyses) : l'appli renvoie vers le site
  (`ccTeamUrl`, `ccPokemonUrl`). Côté appli `src/champions/coupcritique.ts` : critère « Coup Critique » des partenaires,
  points de stats quand les tournois n'en publient pas (`ccSpread`), sets stratégiques (cartes de partenaires, `MetaSets`),
  « Équipes Coup Critique proches de la vôtre » (import). Inclus dans la mise à jour hebdomadaire.
- Onglet Champions = hub (`src/pages/champions/`) : Team Builder (`/champions/equipes`), Tier list (Pokémon par
  usage, cœurs d'équipe), Méta et tournois (`/champions/tournois/:id`, import d'équipe), fiche méta
  (`/champions/pokemon/:id`), Mes stats (journal `matches`, Dexie v4), Règlement (`ChampionsRulesPage`), Pokémon
  autorisés (`/champions/autorises`, même composant en `mode="roster"`, module 04.6).
  Logique testée dans `src/champions/` (`meta.ts`, `sets.ts`, `stats.ts`). Format retenu : `useChampionsFormat()`.
- Équipe Champions : `team.format` (double 4v4 / simple 3v3), `ChampionsPanel` (conseils, usage, vitesses, partenaires)
  dans `TeamPage`, partenaires suggérés `PartnerSuggestions` + `src/champions/partners.ts` (testé : diagnostic de l'équipe,
  critères notés et expliqués — synergie Smogon, tournois, défense talent compris, menaces du top 12, rôles absents,
  stratégies climat/champ/Distorsion `STRATEGIES`, popularité ; règlement en vigueur seulement ; duos ; équipes de tournoi
  proches ; « Ajouter » prend un objet encore libre), `MetaSets` (sets de la méta applicables) dans `MemberPage`.
- Chiffres de référence : `metaView(meta, format)` (`src/champions/meta.ts`, testé) — tant que Smogon est en retard, `f.pokemon` =
  statistiques des tournois du règlement en vigueur (`fromTournaments`), combats classés dans `ladder` (counters, répartitions,
  cœurs, signalés « règlement précédent ») ; texte d'origine `viewSource`. À utiliser partout (hub, tier list, Méta, fiche méta,
  Mes stats, `MetaSets`) plutôt que `meta.formats.find`. Répartitions manquantes (tournois) : `withCCSpreads` (Coup Critique).
  Attaques de la page Méta : part des Pokémon qui la portent (somme des usages ÷ 6). L'onglet Champions reste actif.
- Réseau de l'environnement de dev « POKEDEX » : GitHub, Poképédia, Coup Critique, Smogon, Limitless, Pikalytics,
  PokeTools, MunchStats, Bulbapedia, Serebii.

## Descriptions françaises (Poképédia)
- `scripts/build-pokepedia.ts` (`npm run pokepedia`, après `npm run data:json`) : API MediaWiki de Poképédia, lots de
  50 pages, 1 requête/s, cache `.cache/pokepedia`. Sous-pages `<Nom>/Génération N` (Gén. 1-5) et page principale
  (Légendes Arceus, Z-A). Table des codes `{{Jeu|…}}` → versions dans `CODES`. Instantané versionné
  `data/pokepedia/flavor.json`, fusionné par build-data seulement là où PokéAPI n'a pas de texte français.
- Talents vides dans PokéAPI (Méga récentes) : complétés depuis le Pokédex de Showdown (`missingAbilities`).

## Monde des jeux (Plus : objets, dresseurs, carte)
- `scripts/build-world.ts` (`npm run world`, après `npm run data:json`) : Poképédia, catégories « Lieu de Pokémon … »
  par jeu (versions sœurs fusionnées : Cristal/Or-Argent, Platine/DP…), infobox (sorties nord/sud/est/ouest),
  objets (le titre de section `{{jeu|…}}` prime sur `jeu=` du modèle), Pokémon sauvages (`#invoke:Tableau Pokémon`,
  niveaux et taux), équipes des catégories Champion d'Arène / Membre du Conseil 4 (Maîtres d'après la profession) /
  Rival. Instantanés versionnés `data/world/<jeu>.json` et `trainers.json`, copiés dans `public/data/world/`.
- Cartes des jeux : `scripts/build-maps.ts` (`npm run maps`, après `npm run world` ; `-- --captures` télécharge les
  captures « Localisation … » de Poképédia dans `.cache/maps` pour les outils Python). **Cartes découpées comme dans
  les jeux** : une par région ou DLC (Johto puis Kanto, Kanto puis îles Sevii, Galar puis Isolarmure et Couronneige,
  Paldea puis Kitakami et Terarium), vue d'ensemble d'Alola (îles cliquables, zones `link` → carte de l'île) puis une
  carte par île. Un lieu demandé (`?lieu=`) ouvre la carte qui le montre. Sorties `data/maps/<jeu>.json` (cartes avec `key` ; zones en fractions :
  `box`, `poly` facultatif, `round` pour un cercle, `link`) et images partagées `region-*.webp` / `<jeu>-*.webp`, copiées dans
  `public/data/maps/` et `public/img/maps/` (précache).
  - Kanto → Kalos (`POKEARTH`) : cartes de Serebii Pokéarth et leurs zones `<area>` dessinées à la main, instantanées
    dans `data/maps/pokearth/<région>.{webp,json}`. Découpes en pixels (`crop`) : Kanto (haut de l'image) et îles Sevii (bas). Titres anglais → lieux par `peResolver` (nom anglais de l'infobox `en`, nom français,
    « Route N » → « Chenal N », `PE_ALIAS`, `PE_FALLBACK`) ; erreurs de Pokéarth corrigées dans `PE_FIX` ; lieux dessinés
    sans zone ajoutés dans `PE_ADD` (Verchamps) ; zones reportées depuis les captures de Poképédia dans
    `data/maps/pokearth/<région>-extra.json` (`scripts/extra_zones.py` : affine RANSAC sur les lieux communs, gardée
    seulement si l'écart médian < 5 px : Caverne Azurée, Amaillide).
  - Omega Rubis / Alpha Saphir : carte du jeu reconstituée (`scripts/oras_map.py`, captures ROSA) — grottes et monts
    compris ; curseur rouge retiré de la différence, zone = carré du lieu désigné ou partie recolorée (chenaux).
    Rubis/Saphir/Émeraude gardent la carte de Pokéarth (les grottes n'y sont pas dessinées : listées sous la carte).
  - Alola : `scripts/alola_map.py` — captures USUL = APNG à 2 images (le contour jaune clignote : lire toutes les
    images, Pillow), médiane par île, contour du lieu → polygone ; écran du bas = carte de l'île ; écran du haut = vue d'ensemble
    (contour jaune de l'île surlignée, pixels jaunes seulement : les nuages bougent). Hisui :
    `scripts/hisui_map.py` (trait vert des captures LPA ; Rusti-Cité et les trois lacs relevés à la main). Résultats versionnés dans
    `data/maps/registered/{alola,alola-<île>,hisui}.{webp,json}` (format Pokéarth).
  - Galar, Paldea (`REGISTERED` / `registeredMaps`) : cartes complètes de Pokéarth, captures recalées par
    `scripts/register_maps.py` (OpenCV SIFT + RANSAC → `data/maps/registered/<code>.json` ; centre de la capture ou pointe
    du curseur `cursor-EB.png`). Repères ronds (`pins`). Galar et Couronneige : découpes de `galar.webp` ; Isolarmure :
    `isleofarmor.webp`. Paldea : villes, zones et lieux de la carte (boutiques écartées) ; Frigao et
    Sevaro ajoutées à la main dans `EV.json`, Brasswick et Route 9 dans `EB.json` (`manual`, à conserver si l'on relance le recalage) ; Zone Zéro au cratère
    (`SAME_SPOT`). Boutiques en chaîne écartées ; « Winscor Nord » = Winscor.
  - Appli : `src/world/mapHit.ts` (testé) — toucher = plus petite forme contenant le point, sinon zone la plus proche
    à moins de 22 px. `GameMap` dessine les formes en SVG (contour discret, lieu choisi surligné), zoom de départ
    adapté aux cartes larges. Lieux absents de la carte listés dessous.
  Sans carte : Z-A (plan schématique en grille, `layout`, liaisons réciproques), toujours accessible via « Plan ».
- Dresseurs : **liste de référence relevée à la main** `data/trainers-roster.json` (par jeu : champions dans l'ordre des
  badges — Alola : Capitaines et Doyens dans l'ordre du Tour des Îles —, Conseil 4, Maîtres, rivaux ; précisions `note` — version, DLC, « après l'aventure » ; `name` — nom propre au
  jeu, ex. Barry/René), vérifiée sur les pages « Champion d'Arène », « Conseil 4 » et « Rival » de Poképédia. Les pages
  de la liste sont ajoutées aux catégories ; sous-pages « <Dresseur>/Équipes dans Pokémon … » suivies (rivaux, jeux
  d'après le titre `subpageGames`, lieu = titre de section). `npm run world -- --dresseurs` : seulement les dresseurs.
  Appli : `src/world/roster.ts` (testé, `gameRoster`, `teamRoleIn` : équipes d'un dresseur à plusieurs rôles réparties
  par titre ou lieu — Ligue → Maître) ; jeux sans liste (Z-A) : rôle d'après le titre de l'équipe (`teamRole`). Sprites
  « Sprite <d-sprite> <jeu>.png » en WebP (≤ 160 px) dans `data/trainers/`, copiés dans `public/img/trainers/` (précache).
  Formes régionales des équipes (« Raichu d'Alola ») reconnues.
- Pages : `src/pages/world/` (`/monde/objets`, `/monde/dresseurs`, `/monde/carte?lieu=…`), logique `src/world/world.ts`
  (`useWorldGame` : jeu sélectionné s'il est couvert). Codes 05.7 à 05.9 ; l'onglet Plus reste actif.

## Vérification globale (0.20.0)
- Contrôles reproductibles : `scripts/audit/` (voir son README) — Pokémon, attaques, évolutions vs Showdown, tables des
  types vs table officielle. Corrections tranchées dans `data/overrides/20-verification-globale.json` (talents des
  formes à talent unique, poids Gigamax `null` → « ???,? kg », Ursaluna Lune Vermeille, puissances « 0/1 » de PokéAPI =
  aucune/variable, précisions « 0 » = jamais raté, Extravaillance 15 PP dans EV).
- Pokémon sauvages (`parseWild`) : valeurs par version (`niveau(3-5, R, 3, B)` → une ligne par version, nom en clair via
  `VERSION_NAMES`), « % » sur chaque taux (`10 % (matin)`), zone du tableau (`zone=` → « Hautes herbes (Zone 1) »),
  renforts SOS ignorés, conditions (`précision-taux`) en note.
- Lieux rangés seulement dans la catégorie de région (« Lieu d'Unys ») ajoutés au jeu s'ils y ont des Pokémon ou objets
  (`REGION_GAMES`).
- Fiche : `varietyLabel` (libellés de formes en double → nom complet), sexe au format français (87,5 %).
- Règlement Champions : termes et règles vérifiés dans les scripts du mod Showdown (PP de base ≤ 20, PP en combat
  4 × (PP ÷ 5 + 1), 32 points par stat, IV 31) ; nature = « Alignement statistique ».

## Commandes
- `npm run data` — génère données + images + médias (sprites par jeu, animations, cris ; long la 1re fois)
- `npm run meta` — instantané de la méta Champions (Smogon, Limitless)
- `npm run pokepedia` — instantané des descriptions françaises (Poképédia)
- `npm run world` — instantané des lieux, objets, Pokémon sauvages et dresseurs (Poképédia)
- `npm run maps` — cartes des jeux et zones cliquables (Pokéarth, Poképédia)
- `npm run dev` — serveur de dev
- `npm test` — tests (Vitest)
- `npm run build` — vérification TypeScript + build de production
- `node scripts/gen-icons.mjs` — régénère les icônes PWA (variante retenue : **A** ; variantes A à D dans `scripts/icon-variants.mjs`,
  style graphite assorti à l'écran d'accueil de l'utilisateur ; même dessin que `IconPokedex` de la barre d'onglets)
