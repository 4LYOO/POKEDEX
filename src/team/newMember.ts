import { abilitiesInGen } from '../data/fiche'
import type { Core } from '../data/schema'
import { uid, type Member } from './model'
import type { GameRules } from './rules'

/** Membre par défaut : niveau 50, IV au maximum, premier talent, sexe selon l'espèce. */
export function newMember(core: Core, pokemonId: number, rules: GameRules): Member {
  const p = core.pokemon.find((x) => x.id === pokemonId)!
  const s = core.species.find((x) => x.id === p.sp)!
  const abilities = abilitiesInGen(p, rules.gen)
  const m = rules.ivMax
  return {
    uid: uid(),
    pokemonId,
    nickname: '',
    level: 50,
    gender: s.gender < 0 ? 'N' : s.gender === 8 ? 'F' : 'M',
    shiny: false,
    ability: rules.abilities ? (abilities[0]?.[0] ?? null) : null,
    item: null,
    nature: null,
    evs: [0, 0, 0, 0, 0, 0],
    ivs: [m, m, m, m, m, m],
    moves: [null, null, null, null],
    tera: rules.tera ? p.t[0] : null,
    mega: null,
    gmax: false,
  }
}
