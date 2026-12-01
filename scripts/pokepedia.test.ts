import { describe, expect, it } from 'vitest'
import { cleanWikitext, parseDescriptions } from './build-pokepedia'

describe('Descriptions de Poképédia', () => {
  it('nettoie les modèles et liens courants', () => {
    expect(cleanWikitext("Un {{PCap|Pok}}é{{PCap|mon}} créé par l'[[Homme|homme]].<ref>source</ref>")).toBe("Un Pokémon créé par l’homme.")
    expect(cleanWikitext('{{Infobulle|Texte affiché|bulle}}{{infobulle|*|note}}')).toBe('Texte affiché')
    expect(cleanWikitext('Intimidation (talent){{!}}Intimidation')).toBe('Intimidation')
  })
  it('lit la section, plusieurs jeux par ligne, première forme seulement', () => {
    const page = [
      '== Descriptions du Pokédex ==',
      '{{Générations|1|Descriptions du Pokédex}}',
      '==== Forme normale ====',
      ';{{Jeu|NB}} et {{jeu|N2B2}}',
      ':Au matin de sa vie, la graine sur son dos lui fournit les éléments dont il a besoin pour grandir.',
      ';[[Pokédex Deluxe (Tiger)]]',
      ': Texte hors jeu',
      '==== Forme d’Alola ====',
      ';{{Jeu|NB}}',
      ':Autre forme',
      '== Localisations ==',
    ].join('\n')
    expect(parseDescriptions(page)).toEqual({
      NB: 'Au matin de sa vie, la graine sur son dos lui fournit les éléments dont il a besoin pour grandir.',
      N2B2: 'Au matin de sa vie, la graine sur son dos lui fournit les éléments dont il a besoin pour grandir.',
    })
  })
})
