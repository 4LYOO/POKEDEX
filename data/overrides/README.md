# Corrections manuelles des données

PokéAPI est maintenue par des bénévoles : les jeux récents peuvent être incomplets.
Les fichiers `*.json` de ce dossier sont fusionnés par `scripts/build-data.ts`, par ordre alphabétique.

**Règle d'or : ne jamais inventer de donnée.** N'ajouter qu'une information vérifiée (jeu, source officielle).

## Format

```json
{
  "$source": "D'où vient la correction (jeu, page officielle…)",
  "pokemon":   { "<id ou identifiant>": { "t": [10, 3] } },
  "species":   { "<id>": { "capture": 45 } },
  "moves":     { "<id>": { "p": 90 } },
  "abilities": { "<id>": { "d": "Description" } },
  "items":     { "<id>": { "hold": true } },
  "learnsets": { "<groupe de versions>": { "<id pokémon>": [[idAttaque, méthode, niveau], …] } }
}
```

- Les objets `pokemon`, `species`, `moves`, `abilities`, `items` sont fusionnés champ par champ
  (mêmes clés que dans `public/data/core.json`, `moves.json`…).
- Un `learnset` fourni **remplace** celui de PokéAPI pour ce Pokémon et ce jeu.
  Méthodes : 1 niveau, 2 reproduction, 3 tuteur, 4 CT/CS/DT, 13 rappel.
- Les clés commençant par `$` sont ignorées (commentaires, source).

Après modification : `npm run data:json`, puis relire `data/REPORT.md`.
