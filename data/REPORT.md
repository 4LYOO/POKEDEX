# Rapport des données manquantes

Généré le 30/11/2026 17:58:28 à partir de PokéAPI (commit de6760b).

Contenu : 1025 espèces, 1351 Pokémon (variétés), 1579 formes, 920 attaques, 314 talents, 481 objets.

Les manques se corrigent dans `data/overrides/` (voir le README de ce dossier). Rien n'est inventé.

Sources complémentaires (commits figés dans `data/source.json`) :
- Pokémon Showdown (51d66c4) : Pokémon Champions (règlements, objets, attaques modifiées, attaques des Pokémon absents de PokéAPI).
- Poképédia (www.pokepedia.fr, CC BY-NC-SA) : descriptions du Pokédex en français absentes de PokéAPI (instantané `data/pokepedia/flavor.json`) ; lieux, objets, Pokémon sauvages et dresseurs importants (`data/world/`).
- PKHeX (ab1e177) : lieux de capture de Diamant Étincelant / Perle Scintillante, Légendes Arceus, Écarlate / Violet (versions confondues) et Légendes Z-A, sans taux d'apparition.

## Par jeu

| Jeu | Pokédex | Sans attaques | Sans description | Description en anglais seulement | Lieux de capture |
|---|---:|---:|---:|---:|---|
| Rouge / Vert *(Japon)* | 151 | 0 | 151 | 0 | oui |
| Bleu *(Japon)* | 151 | 0 | 151 | 0 | oui |
| Rouge / Bleu | 151 | 0 | 0 | 0 | oui |
| Jaune | 151 | 0 | 0 | 0 | oui |
| Or / Argent | 251 | 0 | 0 | 0 | oui |
| Cristal | 251 | 0 | 0 | 0 | oui |
| Rubis / Saphir | 202 | 0 | 0 | 0 | oui |
| Émeraude | 202 | 0 | 0 | 0 | oui |
| Colosseum *(hors série)* | — | 0 | 0 | 0 | oui |
| XD *(hors série)* | — | 0 | 0 | 0 | oui |
| Rouge Feu / Vert Feuille | 151 | 0 | 0 | 0 | oui |
| Diamant / Perle | 151 | 0 | 0 | 2 | oui |
| Platine | 210 | 0 | 0 | 0 | oui |
| Or HeartGold / Argent SoulSilver | 256 | 0 | 0 | 0 | oui |
| Noir / Blanc | 156 | 0 | 0 | 0 | oui |
| Noir 2 / Blanc 2 | 301 | 0 | 0 | 3 | oui |
| X / Y | 457 | 0 | 0 | 0 | oui |
| Rubis Oméga / Saphir Alpha | 211 | 0 | 0 | 0 | oui |
| Soleil / Lune | 302 | 0 | 0 | 0 | oui |
| Ultra-Soleil / Ultra-Lune | 403 | 0 | 0 | 0 | oui |
| Let’s Go, Pikachu / Let’s Go, Évoli | 153 | 0 | 0 | 0 | oui |
| Épée / Bouclier | 584 | 0 | 0 | 0 | oui |
| L’île solitaire de l’Armure *(DLC)* | 211 | 0 | 0 | 0 | oui |
| Les terres enneigées de la Couronne *(DLC)* | 210 | 0 | 0 | 0 | oui |
| Diamant Étincelant / Perle Scintillante | 151 | 0 | 0 | 0 | oui |
| Légendes : Arceus | 242 | 0 | 0 | 0 | oui |
| Écarlate / Violet | 664 | 0 | 0 | 0 | oui |
| Le Masque Turquoise *(DLC)* | 200 | 0 | 0 | 0 | oui |
| Le Disque Indigo *(DLC)* | 243 | 0 | 0 | 0 | oui |
| Légendes : Z-A | 364 | 0 | 0 | 0 | oui |
| Méga-Dimension *(DLC)* | 132 | 0 | 0 | 0 | oui |
| Champions *(hors série)* | 231 | 0 | 231 | 0 | **aucun** |

## Points d'attention

- Rouge / Vert : 151 Pokémon sans description du Pokédex.
- Bleu : 151 Pokémon sans description du Pokédex.
- Champions : 231 Pokémon sans description du Pokédex.
