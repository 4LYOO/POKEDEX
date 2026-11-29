import { describe, expect, it } from 'vitest'
import { parseCsv } from './build-data.ts'

describe('parseCsv', () => {
  it('gère guillemets, virgules et retours à la ligne dans les champs', () => {
    const rows = parseCsv('a,b,c\n1,"x, y","ligne\nsuivante"\n2,"il dit ""oui""",\n')
    expect(rows).toEqual([
      ['a', 'b', 'c'],
      ['1', 'x, y', 'ligne\nsuivante'],
      ['2', 'il dit "oui"', ''],
    ])
  })
})
