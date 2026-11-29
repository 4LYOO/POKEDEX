# Cahier des charges : Pokédex complet + Team Builder

Document à fournir à Claude Code. À placer à la racine du projet (ex. `CAHIER_DES_CHARGES.md`) et à référencer dans `CLAUDE.md`.

---

## 1. Objectif

Créer une application Pokédex personnelle, la plus complète possible :

- tous les Pokémon de toutes les générations, avec toutes leurs formes et toutes leurs informations ;
- un tri et un filtrage par région, par jeu de la licence et par n'importe quel critère (type, stats, talent, attaque…) ;
- un team builder complet, qui s'adapte à un jeu donné, à tous les jeux ou aux critères de filtre actifs (ex. équipe monotype Eau) ;
- des extras : formes et shiny, suivi de capture, comparateur, table des types.

Usage strictement personnel, non publié, non commercial.

---

## 2. Contraintes

### Matériel et plateforme
- Appareil principal : iPhone 15 Pro (Safari iOS). Pas de Mac : développement sur PC ou téléphone avec Claude Code.
- Format : web app progressive (PWA) installable sur l'écran d'accueil de l'iPhone, plein écran, sans barre Safari.
- Doit aussi fonctionner sur un navigateur PC (mise en page adaptée aux grands écrans).

### Confidentialité
- Aucune donnée personnelle (équipes, captures, favoris, réglages) ne doit quitter l'appareil.
- Pas de compte, pas d'analytics, pas de traqueur, pas de service tiers au moment de l'exécution.
- Toutes les données personnelles sont stockées en local (IndexedDB).
- Les seules ressources téléchargées sont les données Pokémon publiques et les images, servies par l'hébergement de l'appli elle-même.

### Hors ligne
- Après la première ouverture (et le téléchargement des images, voir 4.4), l'appli fonctionne entièrement sans connexion.

### Langues
- Interface en français.
- Noms des Pokémon, attaques, talents, objets, natures et types en français, avec le nom anglais affiché en secondaire (plus petit, grisé).
- Recherche possible en français ou en anglais.

---

## 3. Stack technique recommandée

Claude Code peut proposer une alternative, en justifiant son choix.

- **Front** : Vite + React + TypeScript.
- **Style** : CSS modules ou Tailwind, au choix, avec un système de design centralisé (variables).
- **Stockage local** : IndexedDB via Dexie.js.
- **PWA** : vite-plugin-pwa (service worker, manifest, cache hors ligne).
- **Liste longue** : virtualisation (ex. @tanstack/react-virtual) pour garder 60/120 fps sur plus de 1 000 entrées.
- **Recherche** : index local en mémoire, insensible aux accents et à la casse (ex. MiniSearch ou un index maison).
- **Hébergement** : GitHub Pages (HTTPS, obligatoire pour installer une PWA). Le dépôt ne contient que du code et des données publiques.

---

## 4. Données

### 4.1 Source
- Source principale : **PokéAPI**.
- Ne pas interroger l'API en direct depuis l'appli. Utiliser à la place le dépôt de données brutes `PokeAPI/api-data` (dump JSON) ou les CSV de `PokeAPI/pokeapi`, traités par un **script de build**.

### 4.2 Pipeline de build des données
Un script Node (`scripts/build-data.ts`) qui :
1. lit le dump PokéAPI ;
2. extrait uniquement les champs utiles, en français et en anglais ;
3. produit des fichiers JSON compacts et découpés (ex. `pokemon.json`, `species.json`, `moves.json`, `abilities.json`, `items.json`, `learnsets/<version-group>.json`, `encounters/<version>.json`, `pokedexes.json`, `types.json`) ;
4. applique les fichiers de correction manuelle (voir 4.5) ;
5. génère un rapport des données manquantes par jeu (ex. « Légendes Z-A : 34 Pokémon sans attaques »).

Le JSON principal (liste et fiches de base) doit rester léger (objectif : moins de 5 Mo compressé). Les données lourdes (learnsets, lieux de capture) sont chargées à la demande et mises en cache.

### 4.3 Données à couvrir

**Espèces et formes**
- Numéro national, numéros régionaux de chaque Pokédex.
- Noms FR/EN, catégorie (« Pokémon Souris »), génération d'apparition.
- Toutes les formes : Méga-Évolutions (y compris Légendes Z-A et Mega Dimension), formes régionales (Alola, Galar, Hisui, Paldea), Gigamax, formes alternatives (Motisma, Deoxys, Zarbi…), différences mâle/femelle.
- Statut : légendaire, fabuleux, ultra-chimère, paradoxe, starter, bébé.
- Taille, poids, taux de capture, bonheur de base, expérience de base, courbe d'expérience, groupes d'œufs, nombre de pas pour l'éclosion, répartition des sexes, couleur, forme du corps, habitat.
- Descriptions du Pokédex pour chaque jeu (FR, sinon EN).

**Combat**
- Types (avec historique : ex. Mélofée était Normal avant la 6e génération, Magnéti n'était pas Acier en 1re génération).
- Statistiques de base et total, avec l'historique des changements par génération.
- Talents (1, 2 et caché) avec description, et date d'apparition.
- EV rapportés.
- Faiblesses, résistances et immunités calculées selon la table des types de la génération du jeu sélectionné (table Gen 1, Gen 2-5, Gen 6+).

**Évolutions**
- Chaîne complète, embranchements compris (Évoli, etc.).
- Conditions détaillées : niveau, objet, échange, bonheur, moment de la journée, lieu, attaque connue, sexe, etc.

**Attaques**
- Pour chaque attaque : type, catégorie (physique / spéciale / statut), puissance, précision, PP, priorité, effet, cible, avec l'historique des valeurs par génération.
- Learnset par groupe de versions : par niveau, par CT/CS/DT, par reproduction, par tuteur, à l'évolution, événements.

**Jeux**
- Liste de tous les jeux principaux, groupés par paire (Rouge/Bleu, Écarlate/Violet…) avec génération et région.
- Pour chaque jeu : son ou ses Pokédex régionaux, les DLC (Isolarmure, Disque Indigo, Mega Dimension…), les lieux de capture et les méthodes de rencontre.
- Exclusivités de version (Pokémon disponible seulement dans une version de la paire).
- **Jeux hors série principale** (Colosseum, XD, Pokémon GO, Champions, Donjon Mystère, Ranger…) : inclus, mais en second plan. L'appli est construite autour de la série principale ; les hors-séries ne servent que d'informations complémentaires (disponibilité, sprites, mentions sur la fiche) et n'apparaissent jamais par défaut.

**Objets et natures**
- Objets tenables (pour le team builder), avec effet et disponibilité par jeu.
- Les 25 natures avec stat augmentée / diminuée.

### 4.4 Images et sons
- Artworks officiels, sprites, et versions shiny, pour chaque forme.
- **Sprites par jeu** : le sprite propre à chaque jeu (Rouge/Bleu, Or/Argent, Rubis/Saphir, Diamant/Perle, Noir/Blanc, X/Y, etc.), affiché selon le jeu sélectionné, avec une galerie de tous les sprites sur la fiche.
- **Sprites animés** quand ils existent (ex. Cristal, Émeraude, Platine, Noir/Blanc, sprites 3D animés des jeux récents), en WebP animé ou GIF optimisé ; sprite fixe sinon.
- **Cris** : cri de chaque Pokémon (et de ses formes quand il diffère), version moderne et version d'origine (8 bits) quand elle existe, en fichier audio compressé (OGG/AAC). Lecture d'un toucher sur l'artwork ou sur un bouton dédié.
- Convertis en WebP et redimensionnés au build pour limiter le poids.
- Servis par l'appli elle-même (aucun appel externe à l'exécution).
- Les miniatures de liste sont incluses d'office. Les artworks grand format et les shiny sont téléchargeables depuis les réglages (« Télécharger toutes les images pour le hors ligne », avec la taille estimée et une barre de progression), sinon chargés et mis en cache au fil de la consultation.

### 4.5 Données manquantes ou incomplètes
PokéAPI est maintenue par des bénévoles : les jeux récents (Légendes Z-A, Mega Dimension, Pokémon Champions) peuvent être incomplets.
- Prévoir un dossier `data/overrides/` avec des fichiers JSON de correction et d'ajout manuels, fusionnés au build.
- Dans l'appli, signaler discrètement une donnée incomplète (ex. « Attaques non disponibles pour ce jeu »), sans jamais afficher de donnée inventée.
- Le rapport de build (4.2) doit lister les manques pour chaque jeu.

### 4.6 Particularités de certains jeux
- Générations 1 et 2 : pas de talents ni de natures ; stat Spécial unique en Gen 1.
- Let's Go Pikachu/Évoli : pas de talents ni d'objets tenus, AV à la place des EV.
- Légendes Arceus : pas de talents ni d'objets tenus en combat, niveaux d'effort à la place des EV.
- Légendes Z-A : système de combat propre et Méga-Évolutions.
- Écarlate/Violet : Téracristal. Épée/Bouclier : Dynamax et Gigamax.

L'appli doit masquer ou adapter les champs qui n'existent pas dans le jeu sélectionné.

---

## 5. Fonctionnalités

### 5.1 Sélecteur de jeu global
- Un sélecteur toujours accessible en haut de l'écran : « Tous les jeux » ou un jeu précis (ex. Écarlate/Violet, avec option d'inclure les DLC).
- La liste présente d'abord les jeux de la série principale, groupés par génération. Les hors-séries sont regroupés dans une section repliée « Autres jeux » en bas du sélecteur, masquable dans les réglages.
- Ce contexte s'applique partout : liste du Pokédex, fiches (types, stats, attaques, descriptions, lieux de capture de ce jeu), table des types, team builder.
- Le choix est mémorisé localement.

### 5.2 Pokédex (liste)
- Vue grille (artworks) et vue liste compacte (sprite, n°, nom FR/EN, types, total des stats).
- **Recherche** : nom FR ou EN, numéro, avec tolérance aux accents et aux fautes légères.
- **Filtres combinables** :
  - région, génération, jeu, Pokédex régional ;
  - type 1 et/ou type 2 (mode « contient » ou « exactement ») ;
  - talent, attaque apprise (dans le jeu sélectionné) ;
  - plage de stats (ex. Vitesse ≥ 100) ;
  - statut (légendaire, fabuleux, starter, paradoxe…) ;
  - stade d'évolution (base, intermédiaire, final, sans évolution) ;
  - formes (inclure Méga, régionales, Gigamax) ;
  - capturé / non capturé (suivi de capture) ;
  - favoris.
- **Tris** : n° national, n° régional du jeu choisi, nom, chaque stat, total des stats, poids, taille. Ordre croissant ou décroissant.
- Compteur de résultats et bouton « Réinitialiser les filtres ».
- Les filtres actifs sont affichés en puces supprimables d'un geste.

### 5.3 Fiche Pokémon
Toutes les informations de 4.3, organisées en sections ou onglets :
1. **En-tête** : artwork, bascule normal/shiny, sélecteur de forme, n°, nom FR/EN, types, catégorie, cri (si disponible).
2. **Infos** : description du jeu sélectionné (avec possibilité de voir celles des autres jeux), taille, poids, sexe, captures, œufs, éclosion, expérience.
3. **Stats** : stats de base en barres, total, calcul des stats min/max au niveau 50 et 100, EV rapportés.
4. **Défense** : grille des faiblesses / résistances / immunités selon la génération.
5. **Talents** : normaux et caché, avec description.
6. **Évolutions** : chaîne visuelle cliquable avec conditions.
7. **Attaques** : du jeu sélectionné, en onglets (niveau, CT, reproduction, tuteur), triables, avec type, catégorie, puissance, précision, PP.
8. **Où le trouver** : lieux, méthode, niveau, taux, par version.
9. **Formes** : toutes les formes avec leurs différences.

Actions : ajouter aux favoris, marquer comme capturé, ajouter à une équipe, comparer.
Navigation : glisser à gauche/droite pour passer au Pokémon précédent/suivant dans l'ordre de la liste actuelle.

### 5.4 Team Builder (complet)
**Gestion des équipes**
- Plusieurs équipes, nommées, classées par jeu, avec dossiers ou étiquettes.
- Dupliquer, renommer, supprimer (avec annulation), réordonner.

**Contexte de l'équipe**
- Jeu de l'équipe : un jeu précis ou « Tous les jeux » (aucune restriction).
- Contraintes optionnelles, cumulables :
  - Pokémon disponibles dans le Pokédex régional du jeu uniquement ;
  - reprendre les filtres actifs du Pokédex (ex. type Eau → équipe monotype Eau) ;
  - exclure légendaires / fabuleux / paradoxes ;
  - pas de doublon d'espèce, pas de doublon d'objet (clause classique).
- Le sélecteur de Pokémon dans l'équipe réutilise la recherche, les filtres et les tris du Pokédex, restreints par ces contraintes.

**Pour chaque membre (6 au maximum)**
- Pokémon et forme, surnom, niveau, sexe, shiny.
- Talent (parmi ceux de l'espèce dans ce jeu).
- Objet tenu (parmi ceux disponibles dans ce jeu).
- Nature.
- EV (total 510, 252 max par stat) et IV (0-31), avec préréglages rapides (« 252 Atq / 252 Vit / 4 PV »…).
- 4 attaques, limitées au learnset de l'espèce dans le jeu choisi, avec recherche et filtres (type, catégorie, puissance).
- Mécaniques du jeu : type Téracristal (Écarlate/Violet), Méga-Évolution (jeux concernés), Gigamax (Épée/Bouclier).
- Stats finales calculées en direct selon niveau, nature, EV et IV (formule de la génération).
- Champs adaptés ou masqués selon le jeu (voir 4.6).

**Analyse de l'équipe**
- Tableau défensif : pour chaque type attaquant, nombre de membres faibles, résistants, immunisés ; faiblesses partagées mises en évidence.
- Couverture offensive : types touchés en super efficace par au moins une attaque de l'équipe ; types non couverts signalés.
- Équilibre : répartition physique / spécial / statut, stats moyennes, classement par vitesse.
- Suggestions : Pokémon du jeu sélectionné (et respectant les contraintes) qui compensent les faiblesses principales. Suggestions transparentes : afficher pourquoi chaque Pokémon est proposé.

**Import / export**
- Export et import au format texte Pokémon Showdown, par copier/coller.
- Export / import de toutes les équipes en fichier JSON local (sauvegarde).

### 5.5 Suivi de capture
- Par jeu : statut « vu », « capturé », « capturé shiny » pour chaque Pokémon du Pokédex régional.
- Barre de progression par jeu et par Pokédex (ex. 312 / 400).
- Saisie rapide : cocher directement depuis la liste (appui long ou bouton).
- Filtre « manquants » dans la liste.

### 5.6 Comparateur
- Comparer 2 ou 3 Pokémon côte à côte : types, stats (barres superposées), talents, faiblesses, taille, poids.
- Accessible depuis une fiche ou depuis la liste.

### 5.7 Types
- Table complète des efficacités, selon la génération du jeu sélectionné.
- Calculateur : choisir 1 ou 2 types défensifs → afficher multiplicateurs ; choisir un type d'attaque → afficher l'efficacité contre chaque type.
- Depuis un type : liste des Pokémon et des attaques de ce type.

### 5.8 Extras
- **Favoris** pour les Pokémon et les attaques.
- **Index des attaques, talents, objets** : listes consultables et filtrables, avec qui peut apprendre ou avoir quoi.
- **Shiny** : bascule globale « afficher en shiny ».

### 5.9 Réglages
- Langue secondaire affichée ou non (anglais).
- Jeu par défaut.
- Thème : clair, sombre, automatique.
- Téléchargement des images pour le hors ligne, avec espace utilisé et bouton pour vider.
- Sauvegarde et restauration complète des données perso (fichier JSON).
- Version des données et date du dernier build.

---

## 6. Design et ergonomie

### Style
- Design **Liquid Glass** façon iOS 26 : surfaces translucides avec flou d'arrière-plan, reflets subtils, ombres douces et vraie profondeur (plusieurs plans).
- Rendu professionnel et soigné. **Aucun émoji** dans l'interface.
- **Ambiance sombre profonde** : fond bleu nuit / quasi noir, sur lequel le verre et les couleurs ressortent.
- **Rappels du rouge Pokédex** (celui de l'objet Pokédex de l'anime et des jeux), utilisé avec parcimonie comme couleur d'accent de l'appli : onglet actif, bouton principal, liseré de l'en-tête, petit voyant lumineux façon Pokédex de l'anime (ex. sur le bouton de cri ou pendant un chargement). Jamais en grands aplats.
- Couleurs de types officielles utilisées en accent (puces de type, fonds de fiche en dégradé léger selon le type principal : une fiche Salamèche est teintée orange).
- La Ball est le seul élément graphique fort ; le reste reste sobre.

### Animations Poké Ball
- **Quatre Balls** dessinées en vectoriel (SVG), fidèles et soignées : Poké Ball, Super Ball, Hyper Ball, Master Ball, avec effet de verre et de relief cohérent avec le reste de l'interface.
- **Choix de la Ball : aléatoire** à chaque animation (sans répéter deux fois de suite la même).
- **Ouverture de l'appli** (lancement à froid uniquement, pas au retour depuis l'arrière-plan) : la Ball apparaît au centre, tremble 3 fois comme lors d'une capture, le bouton central clignote avec un « clic », puis les deux moitiés glissent vers le haut et vers le bas pour révéler l'écran. Durée totale autour de 1,5 s, passable d'un toucher. Les données se chargent pendant l'animation.
- **Transition Ball (fermeture puis ouverture)** réservée aux gros changements : changement d'onglet principal, ouverture d'une équipe. Les deux moitiés glissent l'une vers l'autre, se ferment au centre, puis se rouvrent sur le nouvel écran. Rapide : 500 à 700 ms au total.
- **Ailleurs, transitions légères** : ouverture d'une fiche en zoom depuis sa carte, glissement latéral entre Pokémon, apparition en fondu des panneaux.
- **Chargement** : le bouton central de la Ball pulse (indicateur de chargement réutilisé partout).
- Option dans les réglages pour désactiver les animations Ball ; désactivées automatiquement si « Réduire les animations » est activé sur l'iPhone.
- Son discret de « clic » à l'ouverture, désactivable, et coupé si l'iPhone est en silencieux.

### Liste du Pokédex
- Deux présentations avec un bouton de bascule, choix mémorisé : **grille de cartes** (2 colonnes sur iPhone, artwork, n°, nom, types) et **liste compacte** (sprite, n°, nom FR/EN, types, total des stats).
- Icônes de type en SVG, cohérentes avec le style.
- Typographie système iOS (SF Pro via `-apple-system`), hiérarchie claire.

### Navigation
- Barre d'onglets en bas, en verre : **Pokédex**, **Équipes**, **Suivi**, **Types**, **Plus** (index des attaques/talents/objets, comparateur, réglages).
- Sélecteur de jeu global en haut.
- Gestes iOS : retour par glissement depuis le bord, glissement entre Pokémon sur la fiche.
- Respect des zones sûres (encoche, Dynamic Island, barre d'accueil).

### Ergonomie
- Intuitif et efficace : 2 touchers maximum pour atteindre une fiche depuis la recherche.
- Cibles tactiles d'au moins 44 px.
- Animations fluides adaptées à l'écran 120 Hz, désactivées si « Réduire les animations » est activé sur l'iPhone.
- États vides, chargements (squelettes) et messages d'erreur soignés.
- Annulation possible après chaque suppression.

---

## 7. Performances

- Premier affichage de la liste en moins de 1 seconde après la première installation.
- Recherche et filtres instantanés (moins de 100 ms) sur toutes les espèces et formes.
- Défilement fluide de la liste complète.
- Taille de l'appli de base raisonnable ; les images grand format restent optionnelles (voir 4.4).

---

## 8. Plan de développement par étapes

Demander à Claude Code de réaliser le projet dans cet ordre, en validant chaque étape avant la suivante.

1. **Fondations** : projet Vite/React/TS, PWA installable, design system Liquid Glass (sombre + accents rouge Pokédex), les 4 Balls en SVG et leurs animations, barre d'onglets, déploiement GitHub Pages.
2. **Pipeline de données** : script de build, JSON compacts, images WebP, rapport des manques.
3. **Pokédex** : liste virtualisée, recherche, filtres, tris, sélecteur de jeu global.
4. **Fiche Pokémon** : toutes les sections de 5.3.
5. **Types** : table et calculateur par génération.
6. **Team Builder** : équipes, membres, contraintes, stats calculées.
7. **Analyse d'équipe** : défense, couverture, suggestions, import/export Showdown.
8. **Suivi de capture, comparateur, favoris, index**.
9. **Réglages, sauvegarde, hors ligne complet, finitions et accessibilité**.

---

## 9. Critères de validation

Contrôles à faire passer (tests automatisés si possible) :

- Mélofée affiche le type Normal en Rouge/Bleu et Fée en Écarlate/Violet.
- Une attaque Spectre contre un type Psy est inefficace (x0) dans la table Gen 1, super efficace (x2) à partir de la Gen 2.
- Le filtre « Écarlate/Violet » + « Pokédex de Paldea » n'affiche que les Pokémon de ce Pokédex, numérotés dans l'ordre régional.
- Dans une équipe Rouge/Bleu, les champs talent, objet et nature sont masqués.
- Le sélecteur d'attaques d'un membre ne propose que les attaques apprises dans le jeu de l'équipe.
- Une équipe créée hors ligne est retrouvée après fermeture et réouverture de l'appli.
- En mode avion, l'appli s'ouvre et toutes les fonctions marchent (images téléchargées comprises).
- Aucune requête réseau vers un domaine tiers dans les outils de développement.
- Les stats calculées d'un Pokémon niveau 100 correspondent à celles d'un calculateur de référence (ex. Showdown).

---

## 10. Points ouverts

À trancher pendant le développement :

- Maquettes détaillées des écrans (fiche, team builder) : à valider sur l'appli lors de l'étape 1.
- Synchronisation future avec un autre appareil (PC) : non prévue pour l'instant, la sauvegarde JSON suffit.
