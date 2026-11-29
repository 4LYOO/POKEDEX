# Pokédex

Pokédex personnel complet et team builder, en web app progressive (PWA) installable sur iPhone, entièrement hors ligne.

Voir [`CAHIER_DES_CHARGES.md`](./CAHIER_DES_CHARGES.md).

## Développement

```sh
npm install
npm run data     # données PokéAPI + images (≈ 1 min la première fois)
npm run dev      # http://localhost:5173/pokedex/
npm test
npm run build
```

## Déploiement

Le workflow `.github/workflows/deploy.yml` publie sur GitHub Pages à chaque push sur `main`
(Réglages du dépôt → Pages → Source : **GitHub Actions**).

## Installation sur iPhone

Ouvrir l'adresse GitHub Pages dans Safari → bouton Partager → **Sur l'écran d'accueil**.

Usage strictement personnel, non commercial. Pokémon et les noms associés sont des marques de Nintendo, Game Freak et The Pokémon Company.
