import { describe, expect, it } from 'vitest'
import { areas8a, areas8b, areas9, areas9a, binLinker } from './pkhex'

/** Conteneur BinLinker de test : identifiant, nombre d'entrées, positions (u32 ou u16), données. */
function linker(entries: number[][], wide: boolean) {
  const size = wide ? 4 : 2
  const header = 4 + (entries.length + 1) * size
  const out: number[] = [0x62, 0x73, entries.length & 0xff, entries.length >> 8]
  let pos = header
  const offsets = [pos, ...entries.map((e) => (pos += e.length))]
  for (const o of offsets) for (let i = 0; i < size; i++) out.push((o >> (8 * i)) & 0xff)
  return new Uint8Array([...out, ...entries.flat()])
}

describe('Tables de rencontre PKHeX', () => {
  it('conteneur BinLinker (u32 et u16)', () => {
    for (const wide of [true, false]) {
      const parts = binLinker(linker([[1, 2, 3], [4, 5]], wide), wide)
      expect(parts.map((p) => [...p])).toEqual([[1, 2, 3], [4, 5]])
    }
  })
  it('DEPS : lieu, type, espèce et forme sur 16 bits', () => {
    // Route 201 (id 0x10), herbes (1) ; Étourmi 396 niv. 2-3 ; Sancoki forme 1 (Est) : 422 | 1 << 11
    const formRaw = 422 | (1 << 11)
    const a = areas8b(new Uint8Array([0x10, 0x00, 1, 0, 396 & 0xff, 396 >> 8, 2, 3, formRaw & 0xff, formRaw >> 8, 20, 22]))
    expect(a).toEqual({
      locations: [16],
      type: 1,
      slots: [
        { species: 396, form: 0, min: 2, max: 3 },
        { species: 422, form: 1, min: 20, max: 22 },
      ],
    })
  })
  it('Légendes Arceus : plusieurs lieux, alignement pair, Baron', () => {
    // 2 lieux (6, 7) → 3 octets, alignés à 4 ; type 0 ; 1 emplacement : Keunotor 399 Baron niv. 17-29
    const a = areas8a(new Uint8Array([2, 6, 7, 0, 0, 1, 399 & 0xff, 399 >> 8, 0, 1, 17, 29, 0, 0]))
    expect(a).toEqual({ locations: [6, 7], type: 0, slots: [{ species: 399, form: 0, alpha: true, min: 17, max: 29 }] })
  })
  it('Écarlate / Violet et Z-A', () => {
    expect(areas9(new Uint8Array([6, 0, 0, 0, 915 & 0xff, 915 >> 8, 0, 0, 2, 5, 0, 0])).slots[0]).toEqual({ species: 915, form: 0, min: 2, max: 5 })
    expect(areas9a(new Uint8Array([10, 1, 0, 0, 16, 0, 0, 0, 3, 8, 1, 0]), 0)).toEqual({
      locations: [266],
      type: 0,
      slots: [{ species: 16, form: 0, min: 3, max: 8, alpha: true }],
    })
  })
})
