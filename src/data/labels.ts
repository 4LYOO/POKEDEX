import type { FormKind, SortKey, Stage, Status } from './filter'

export const STAT_LABELS = ['PV', 'Attaque', 'Défense', 'Atq. Spé.', 'Déf. Spé.', 'Vitesse']
export const STAT_SHORT = ['PV', 'Atq', 'Déf', 'SpA', 'SpD', 'Vit']

export const STATUS_LABELS: Record<Status, string> = {
  legendary: 'Légendaire',
  mythical: 'Fabuleux',
  ultraBeast: 'Ultra-Chimère',
  paradox: 'Paradoxe',
  starter: 'Starter',
  baby: 'Bébé',
  regular: 'Ordinaire',
}

export const STAGE_LABELS: Record<Stage, string> = {
  base: 'Base',
  middle: 'Intermédiaire',
  final: 'Final',
  single: 'Sans évolution',
}

export const FORM_LABELS: Record<FormKind, string> = {
  mega: 'Méga-Évolutions',
  regional: 'Formes régionales',
  gmax: 'Gigamax',
  other: 'Autres formes',
}

export const REGION_ORDER = ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola', 'galar', 'hisui', 'paldea']

export const SORT_LABELS: Record<Exclude<SortKey, 'auto'>, string> = {
  national: 'N° national',
  regional: 'N° régional',
  name: 'Nom',
  0: 'PV',
  1: 'Attaque',
  2: 'Défense',
  3: 'Atq. Spé.',
  4: 'Déf. Spé.',
  5: 'Vitesse',
  total: 'Total des stats',
  weight: 'Poids',
  height: 'Taille',
}

export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']

export const pad = (n: number, size = 4) => String(n).padStart(size, '0')
