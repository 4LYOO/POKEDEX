# Contrôles des données (vérification globale)

Comparaisons des données générées (`public/data`) avec des sources indépendantes, à relancer après `npm run data` :

- `node scripts/audit/pokemon.ts` : types, statistiques de base, talents, taille et poids comparés au Pokédex de
  Showdown (commit figé). Écarts attendus et tranchés : formes cosmétiques, Pokémon Dominants et formes à talent
  unique (corrigés dans `data/overrides/20-verification-globale.json`), poids des Gigamax (non indiqué dans les jeux).
- `node scripts/audit/moves.ts` : type, catégorie, puissance, précision et PP des attaques (Showdown).
- `node scripts/audit/evo.ts` : niveaux et objets d'évolution (Showdown).
- `node scripts/audit/types.mjs` : tables des types (Gén. 1, Gén. 2 à 5, Gén. 6+) contre la table officielle.

Showdown est lu comme du texte (jamais exécuté). Tout écart se tranche d'après les jeux ou Poképédia avant correction.

Écarts connus et acceptés (vérifiés) : Amphinobi (Synergie) et Zygarde (Rassemblement) ont ces talents sur des variétés
séparées dans PokéAPI ; apostrophes typographiques (« Dragon’s Maw ») ; Okidogi 92,2 kg, Dialga et Palkia Originels
848,7 kg et 659 kg (valeurs des jeux) ; Météno Météore et Nigirigon : correspondances de noms du script.
