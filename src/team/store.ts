import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { DEFAULT_CONSTRAINTS, uid, type ChampionsFormat, type Member, type Team } from './model'

/** Toutes les équipes, dans l'ordre choisi (mise à jour en direct). */
export function useTeams(): Team[] | undefined {
  return useLiveQuery(() => db.teams.orderBy('order').toArray(), [])
}

export function useTeam(id: string | undefined): Team | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.teams.get(id)) ?? null) : null), [id])
}

export async function createTeam(gameKey: string, name?: string, format?: ChampionsFormat): Promise<Team> {
  const count = await db.teams.count()
  const last = await db.teams.orderBy('order').last()
  const team: Team = {
    id: uid(),
    name: name ?? `Équipe ${count + 1}`,
    gameKey,
    ...(gameKey === 'champions' ? { format: format ?? 'doubles' } : {}),
    tags: [],
    order: (last?.order ?? 0) + 1,
    constraints: { ...DEFAULT_CONSTRAINTS },
    members: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
  await db.teams.add(team)
  return team
}

export async function updateTeam(id: string, patch: Partial<Team>) {
  await db.teams.update(id, { ...patch, updatedAt: Date.now() })
}

export async function duplicateTeam(team: Team) {
  const last = await db.teams.orderBy('order').last()
  const copy: Team = {
    ...structuredClone(team),
    id: uid(),
    name: `${team.name} (copie)`,
    order: (last?.order ?? 0) + 1,
    members: team.members.map((m) => ({ ...structuredClone(m), uid: uid() })),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
  await db.teams.add(copy)
  return copy
}

/** Supprime et renvoie de quoi annuler. */
export async function deleteTeam(team: Team) {
  await db.teams.delete(team.id)
  return () => db.teams.put(team)
}

/** Échange la position de deux équipes. */
export async function swapOrder(a: Team, b: Team) {
  await db.transaction('rw', db.teams, async () => {
    await db.teams.update(a.id, { order: b.order })
    await db.teams.update(b.id, { order: a.order })
  })
}

export async function setMember(team: Team, index: number, member: Member | null) {
  const members = [...team.members]
  if (member === null) members.splice(index, 1)
  else if (index >= members.length) members.push(member)
  else members[index] = member
  await updateTeam(team.id, { members })
}
