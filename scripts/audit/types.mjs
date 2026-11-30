import { readFileSync } from 'node:fs'
const core = JSON.parse(readFileSync('public/data/core.json', 'utf8'))
const key = new Map(core.types.map((t) => [t.id, t.key]))
// Table officielle (Gén. 6+) : attaquant → { défenseur: multiplicateur ≠ 1 }
const G6 = {
  normal: { rock: .5, ghost: 0, steel: .5 },
  fire: { fire: .5, water: .5, grass: 2, ice: 2, bug: 2, rock: .5, dragon: .5, steel: 2 },
  water: { fire: 2, water: .5, grass: .5, ground: 2, rock: 2, dragon: .5 },
  electric: { water: 2, electric: .5, grass: .5, ground: 0, flying: 2, dragon: .5 },
  grass: { fire: .5, water: 2, grass: .5, poison: .5, ground: 2, flying: .5, bug: .5, rock: 2, dragon: .5, steel: .5 },
  ice: { fire: .5, water: .5, grass: 2, ice: .5, ground: 2, flying: 2, dragon: 2, steel: .5 },
  fighting: { normal: 2, ice: 2, poison: .5, flying: .5, psychic: .5, bug: .5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: .5 },
  poison: { grass: 2, poison: .5, ground: .5, rock: .5, ghost: .5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: .5, poison: 2, flying: 0, bug: .5, rock: 2, steel: 2 },
  flying: { electric: .5, grass: 2, fighting: 2, bug: 2, rock: .5, steel: .5 },
  psychic: { fighting: 2, poison: 2, psychic: .5, dark: 0, steel: .5 },
  bug: { fire: .5, grass: 2, fighting: .5, poison: .5, flying: .5, psychic: 2, ghost: .5, dark: 2, steel: .5, fairy: .5 },
  rock: { fire: 2, ice: 2, fighting: .5, ground: .5, flying: 2, bug: 2, steel: .5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: .5 },
  dragon: { dragon: 2, steel: .5, fairy: 0 },
  dark: { fighting: .5, psychic: 2, ghost: 2, dark: .5, fairy: .5 },
  steel: { fire: .5, water: .5, electric: .5, ice: 2, rock: 2, steel: .5, fairy: 2 },
  fairy: { fire: .5, fighting: 2, poison: .5, dragon: 2, dark: 2, steel: .5 },
}
const clone = (o) => JSON.parse(JSON.stringify(o))
// Gén. 2 à 5 : pas de Fée ; l'Acier résiste au Spectre et aux Ténèbres
const G2 = clone(G6); delete G2.fairy; for (const a of Object.values(G2)) delete a.fairy
G2.ghost.steel = .5; G2.dark.steel = .5
// Gén. 1 : pas d'Acier ni de Ténèbres ; Spectre → Psy 0 ; Insecte ↔ Poison 2 ; Glace → Feu 1 ; Psy non résisté par…
const G1 = clone(G2); delete G1.steel; delete G1.dark; for (const a of Object.values(G1)) { delete a.steel; delete a.dark }
G1.ghost.psychic = 0; G1.bug.poison = 2; G1.poison.bug = 2; delete G1.ice.fire
delete G1.fire.steel
const charts = { 1: G1, 2: G2, 6: G6 }
for (const [gen, chart] of Object.entries(core.typeCharts)) {
  const ref = charts[gen]
  if (!ref) { console.log('génération inconnue', gen); continue }
  const errs = []
  const types = chart.types.map((t) => key.get(t))
  for (const a of types) for (const d of types) {
    const mine = chart.m[core.types.find((t) => t.key === a).id]?.[core.types.find((t) => t.key === d).id] ?? 1
    const exp = ref[a]?.[d] ?? 1
    if (mine !== exp) errs.push(`${a}→${d}: ${mine} (attendu ${exp})`)
  }
  const expTypes = Object.keys(ref).sort().join()
  console.log(`Table ${gen} : ${types.length} types${types.slice().sort().join() === expTypes ? '' : ' ≠ ' + expTypes}, écarts ${errs.length}`, errs.join(' ; '))
}
