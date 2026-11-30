/**
 * Dresseurs importants d'un jeu, rangés comme dans le jeu : liste de référence relevée à la main
 * (data/trainers-roster.json → trainers.json `roster`), ordre des badges, du Conseil 4, etc.
 * Un dresseur à plusieurs rôles dans un même jeu (Blue rival puis Maître, Travis rival puis Champion d'Arène,
 * Pectorius Doyen puis Conseil 4) voit ses équipes réparties selon leur titre ou leur lieu.
 */
export type Role = 'gym' | 'elite' | 'champion' | 'rival'
export const ROLES: Role[] = ['gym', 'elite', 'champion', 'rival']

export type RosterTeam = { g: string[]; role?: Role; label?: string; title?: string; img?: string }
export type RosterTrainer<T extends RosterTeam = RosterTeam> = { id: string; name: string; role: Role; teams: T[] }
export type RosterEntry = { id: string; note?: string; name?: string }
export type Roster = Record<string, Partial<Record<Role, RosterEntry[]>>>

/** Combat de la Ligue (titre de Maître) d'après le titre ou le lieu de l'équipe. */
const LEAGUE = /Maître|Ligue|Plateau Indigo|titre|Éternara/i

/** Rôle d'une équipe parmi les rôles du dresseur dans ce jeu. */
export function teamRoleIn<T extends RosterTeam>(team: T, roles: Role[]): Role {
  if (roles.length === 1) return roles[0]
  if (team.role && roles.includes(team.role)) return team.role
  const text = `${team.title ?? ''} ${team.label ?? ''}`
  if (roles.includes('champion') && LEAGUE.test(text)) return 'champion'
  if (roles.includes('rival')) return 'rival'
  return roles[0]
}

export type RosterRow<T extends RosterTeam> = { key: string; id: string; name: string; note?: string; role: Role; teams: T[] }

/** Lignes à afficher pour un jeu, dans l'ordre (null : pas de liste de référence pour ce jeu). */
export function gameRoster<T extends RosterTeam>(roster: Roster | undefined, trainers: RosterTrainer<T>[], game: string): RosterRow<T>[] | null {
  const byRole = roster?.[game]
  if (!byRole) return null
  const byId = new Map(trainers.map((t) => [t.id, t]))
  const rolesOf = (id: string) => ROLES.filter((r) => byRole[r]?.some((e) => e.id === id))
  const rows: RosterRow<T>[] = []
  for (const role of ROLES)
    for (const e of byRole[role] ?? []) {
      const t = byId.get(e.id)
      if (!t) continue
      const roles = rolesOf(e.id)
      const teams = t.teams.filter((team) => team.g.includes(game) && teamRoleIn(team, roles) === role)
      rows.push({ key: `${role}-${e.id}-${e.note ?? ''}`, id: e.id, name: e.name ?? t.name, note: e.note, role, teams })
    }
  return rows
}
