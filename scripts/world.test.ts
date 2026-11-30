import { describe, expect, it } from 'vitest'
import { gamesOf, layout, parseInfobox, parseItems, parseTeams, parseWild } from './build-world'

describe('Monde (Poképédia)', () => {
  it('codes de jeux, combinés compris', () => {
    expect(gamesOf('RBJ')).toEqual(['red-blue', 'yellow'])
    expect(gamesOf('LGPÉ')).toEqual(['lets-go-pikachu-lets-go-eevee'])
    expect(gamesOf('SLUSUL')).toEqual(['sun-moon', 'ultra-sun-ultra-moon'])
  })
  it('objets : le titre de section prime sur le paramètre jeu=', () => {
    const page = ['== [[Objet]]s ==', ';{{jeu|RBJ}}', '{|', '! colspan="3" | Objet donné', '|-', '| {{Objet|Potion|jeu=RB}}', '| Donnée par un employé.', '|}', '== Dresseurs =='].join('\n')
    expect(parseItems(page)).toEqual([{ name: 'Potion', games: ['red-blue', 'yellow'], qty: 1, how: 'Donnée par un employé.', kind: 'Objet donné' }])
  })
  it('Pokémon sauvages : méthode, niveaux, taux et version', () => {
    const page = '{{#invoke:Tableau Pokémon|sauvage|jeu=LGPE|\nHautes herbes\nRoucool / niveau(3-4) taux(40)\nMystherbe / niveau(3-4) taux(30, LGP)\n}}'
    expect(parseWild(page)).toEqual([
      { games: ['lets-go-pikachu-lets-go-eevee'], method: 'Hautes herbes', name: 'Roucool', form: null, levels: '3-4', rate: '40 %', note: null },
      { games: ['lets-go-pikachu-lets-go-eevee'], method: 'Hautes herbes', name: 'Mystherbe', form: null, levels: '3-4', rate: '30 %', note: 'Let’s Go Pikachu' },
    ])
  })
  it('Pokémon sauvages : valeurs par version, moments de la journée, zones', () => {
    const jade = parseWild('{{#invoke:Tableau Pokémon|sauvage|jeu=RB|\nHautes herbes\nAspicot / niveau(3-5, R, 3, B) taux(45, R, 5, B)\nChrysacier / niveau(4, 6) taux(25)\n}}')
    expect(jade.map((w) => [w.name, w.levels, w.rate, w.note])).toEqual([
      ['Aspicot', '3-5', '45 %', 'Rouge'],
      ['Aspicot', '3', '5 %', 'Bleu'],
      ['Chrysacier', '4, 6', '25 %', null],
    ])
    const johto = parseWild('{{#invoke:Tableau Pokémon|sauvage|jeu=HGSS|\nHautes herbes\nRoucool / niveau(3-7) taux-matin(10) taux-jour(15)\nChenipan / niveau(3) taux-journée(40, HG)\n}}')
    expect(johto.map((w) => [w.name, w.rate, w.note])).toEqual([
      ['Roucool', '10 % (matin), 15 % (jour)', null],
      ['Chenipan', '40 % (journée)', 'Or HeartGold'],
    ])
    const alola = parseWild('{{#invoke:Tableau Pokémon|sauvage|jeu=SL|zone=zone 1|\nHautes herbes\nPichu / niveau(3-5) taux(5) renfort[Pichu, Pikachu] taux-renfort(80, 15)\n}}')
    expect(alola[0]).toMatchObject({ method: 'Hautes herbes (Zone 1)', rate: '5 %', note: null })
  })
  it('infobox : sorties', () => {
    const info = parseInfobox('{{Infobox Route\n| nom=Route 1\n| sortiesud=[[Bourg Palette]]\n| sortienord=[[Jadielle]]\n}}')
    expect(info?.exits).toEqual({ n: ['Jadielle'], s: ['Bourg Palette'], e: [], w: [] })
  })
  it('équipes : jeu, revanche, Pokémon', () => {
    const page = [
      '== Dans les jeux vidéo ==',
      '==== {{Jeu|RB}} ====',
      '{{Tableau Dresseur',
      '| jeu=RB',
      '| p1-nom=Racaillou',
      '| p1-niveau=12',
      '| p1-capacité1=Charge',
      '}}',
      '===== Revanche =====',
      '{{Tableau Dresseur',
      '| p1-nom=Onix',
      '| p1-niveau=60',
      '}}',
      '== Dans les dessins animés ==',
    ].join('\n')
    const teams = parseTeams(page)
    expect(teams.map((t) => [t.games, t.label, t.party.map((m) => [m.name, m.level])])).toEqual([
      [['red-blue'], '', [['Racaillou', 12]]],
      [['red-blue'], 'Revanche', [['Onix', 60]]],
    ])
    expect(teams[0].party[0].moves).toEqual(['Charge'])
  })
  it('disposition : liaisons réciproques, une case par lieu', () => {
    const exits = new Map([
      ['Route 1', { n: ['Jadielle'], s: ['Bourg Palette'], e: [], w: [] }],
      ['Souterrain', { n: ['Route 1'], s: [], e: [], w: [] }],
    ])
    const pos = layout(['Route 1', 'Jadielle', 'Bourg Palette', 'Souterrain'], exits)
    const at = (k: string) => pos.get(k)!
    expect(at('Jadielle')[1]).toBeLessThan(at('Route 1')[1])
    expect(at('Bourg Palette')[1]).toBeGreaterThan(at('Route 1')[1])
    expect(new Set([...pos.values()].map((p) => p.join(','))).size).toBe(4)
  })
})
