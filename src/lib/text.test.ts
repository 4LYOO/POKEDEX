import { describe, expect, it } from 'vitest'
import { normalize } from './text'

describe('normalize', () => {
  it('ignore accents et casse', () => {
    expect(normalize('Salamèche')).toBe('salameche')
    expect(normalize('ÉVOLI')).toBe('evoli')
    expect(normalize("M. Mime")).toBe('m mime')
  })
})
