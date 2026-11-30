import { describe, expect, it } from 'vitest'
import { gameRoster, teamRoleIn, type Roster, type RosterTrainer } from './roster'

const trainers: RosterTrainer[] = [
  {
    id: 'blue',
    name: 'Blue',
    role: 'gym',
    teams: [
      { g: ['red-blue'], title: 'Blue', label: 'Bourg Palette' },
      { g: ['red-blue'], title: 'Rival', label: 'Plateau Indigo' },
      { g: ['gold-silver'], role: 'gym', title: 'Champion Blue' },
    ],
  },
  { id: 'peter', name: 'Peter', role: 'champion', teams: [{ g: ['red-blue'], title: 'Peter' }, { g: ['gold-silver'], role: 'champion', title: 'Maître Peter' }] },
  { id: 'pierre', name: 'Pierre', role: 'gym', teams: [{ g: ['red-blue'], role: 'gym' }] },
  { id: 'ondine', name: 'Ondine', role: 'gym', teams: [{ g: ['red-blue'], role: 'gym' }] },
]
const roster: Roster = {
  'red-blue': {
    gym: [{ id: 'pierre' }, { id: 'ondine' }],
    elite: [{ id: 'peter' }],
    champion: [{ id: 'blue' }],
    rival: [{ id: 'blue', note: 'Voisin' }],
  },
}

describe('dresseurs importants d’un jeu', () => {
  it('suit l’ordre et les rôles de la liste de référence, pas la catégorie de Poképédia', () => {
    const rows = gameRoster(roster, trainers, 'red-blue')!
    expect(rows.map((r) => `${r.role}:${r.name}`)).toEqual(['gym:Pierre', 'gym:Ondine', 'elite:Peter', 'champion:Blue', 'rival:Blue'])
    expect(rows.find((r) => r.role === 'rival')?.note).toBe('Voisin')
  })
  it('répartit les équipes d’un dresseur à plusieurs rôles (rival puis Maître)', () => {
    const rows = gameRoster(roster, trainers, 'red-blue')!
    expect(rows.find((r) => r.role === 'champion')?.teams.map((t) => t.label)).toEqual(['Plateau Indigo'])
    expect(rows.find((r) => r.role === 'rival')?.teams.map((t) => t.label)).toEqual(['Bourg Palette'])
    // Un seul rôle dans le jeu : toutes ses équipes, quel que soit leur titre
    expect(rows.find((r) => r.id === 'peter')?.teams).toHaveLength(1)
  })
  it('titre de l’équipe prioritaire (Doyen puis Conseil 4)', () => {
    expect(teamRoleIn({ g: [], role: 'elite', title: 'Pectorius · du Conseil 4' }, ['gym', 'elite'])).toBe('elite')
    expect(teamRoleIn({ g: [], role: 'gym', title: 'Pectorius · le Doyen' }, ['gym', 'elite'])).toBe('gym')
    expect(teamRoleIn({ g: [], title: 'Travis · le Dresseur' }, ['gym', 'rival'])).toBe('rival')
  })
  it('pas de liste pour le jeu : null (classement d’après les équipes)', () => {
    expect(gameRoster(roster, trainers, 'legends-za')).toBeNull()
  })
})
