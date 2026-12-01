// Variantes de l’icône de l’appli (style graphite, assorti aux icônes « sombres » d’iOS). Choix : ICON_VARIANT dans gen-icons.mjs.
export const DEFS = `
  <linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d3d42"/><stop offset="1" stop-color="#161618"/></linearGradient>
  <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".22"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".04"/><stop offset="1" stop-color="#ffffff" stop-opacity=".1"/></linearGradient>
  <linearGradient id="ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2f2f5"/><stop offset="1" stop-color="#a1a1a8"/></linearGradient>
  <linearGradient id="inkDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2a2e"/><stop offset="1" stop-color="#101012"/></linearGradient>
  <radialGradient id="lens" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#bfe9ff"/><stop offset=".45" stop-color="#2a8fe8"/><stop offset="1" stop-color="#0a3c80"/></radialGradient>
  <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity=".55"/></filter>`
const tile = `<rect width="200" height="200" fill="url(#tile)"/><rect x="3" y="3" width="194" height="194" rx="44" fill="none" stroke="url(#rim)" stroke-width="3"/>`
const wrap = (body, bg = true) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs>${DEFS}</defs>${bg ? tile : ''}${body}</svg>`
// Symbole de l'onglet (24 × 24), agrandi
const symbol = (sw) => `<g fill="none" stroke="url(#ink)" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" transform="translate(100 100) scale(5.6) translate(-12 -12)">
  <rect x="4" y="2.5" width="16" height="19" rx="3"/><path d="M4 9.5 H10 L12 7.5 H20"/><circle cx="7.6" cy="6" r="1.6"/>
  <circle cx="12" cy="5" r="0.45" fill="url(#ink)" stroke="none"/><circle cx="14.4" cy="5" r="0.45" fill="url(#ink)" stroke="none"/>
  <path d="M7.5 12.5 H16.5 V16.6 L15.1 18 H7.5 Z"/></g>`
// Pokédex plein en relief (même dessin)
const solid = (color) => `<g filter="url(#sh)">
  <rect x="45" y="28" width="110" height="144" rx="20" fill="url(#ink)"/>
  <path d="M45 72 H90 L102 58 H155" fill="none" stroke="#5a5a60" stroke-width="4"/>
  ${color ? '<circle cx="72" cy="50" r="13" fill="#e8e8ec"/><circle cx="72" cy="50" r="9.5" fill="url(#lens)"/><circle cx="98" cy="44" r="4.5" fill="#ff3a4c"/><circle cx="111" cy="44" r="4.5" fill="#ffd21f"/><circle cx="124" cy="44" r="4.5" fill="#3cdc5a"/>' : '<circle cx="72" cy="50" r="12" fill="url(#inkDark)"/><circle cx="72" cy="50" r="5" fill="#5a5a60"/><circle cx="98" cy="44" r="4" fill="#5a5a60"/><circle cx="111" cy="44" r="4" fill="#5a5a60"/>'}
  <path d="M68 90 H132 V134 L122 144 H68 Z" fill="url(#inkDark)"/></g>`
export const VARIANTS = {
  A: wrap(symbol(1.7)),
  B: wrap(solid(false)),
  C: wrap(solid(true)),
  D: wrap(`<g filter="url(#sh)" fill="none" stroke="url(#ink)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">
      <rect x="28" y="44" width="68" height="112" rx="14"/><rect x="104" y="44" width="68" height="112" rx="14"/>
      <circle cx="52" cy="70" r="10"/><path d="M44 112 H80 M44 130 H70"/>
      <path d="M118 66 H158 V110 L150 118 H118 Z"/><path d="M118 138 H158"/></g>`),
}
