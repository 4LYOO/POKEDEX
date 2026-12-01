// Génère les icônes PWA (PNG) à partir d'un SVG, avec le Chromium préinstallé.
// Usage : node scripts/gen-icons.mjs
import { createRequire } from 'node:module'
// Playwright est préinstallé globalement dans l'environnement de dev
const { chromium } = createRequire(import.meta.url)('playwright')
import { writeFileSync } from 'node:fs'

const ball = (r) => `
  <defs>
    <radialGradient id="top" cx="35%" cy="25%" r="85%"><stop offset="0" stop-color="#ff5a5f"/><stop offset=".45" stop-color="#e3132b"/><stop offset="1" stop-color="#8e0a1c"/></radialGradient>
    <radialGradient id="bot" cx="35%" cy="30%" r="90%"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#e6e8ef"/><stop offset="1" stop-color="#8d93a6"/></radialGradient>
    <radialGradient id="spec" cx="32%" cy="22%" r="45%"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".6" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="bg" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#2a0910"/><stop offset=".6" stop-color="#0a0a0c"/><stop offset="1" stop-color="#000"/></radialGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ff1e3c" stop-opacity=".35"/><stop offset="1" stop-color="#ff1e3c" stop-opacity="0"/></radialGradient>
    <clipPath id="c"><circle cx="100" cy="100" r="92"/></clipPath>
  </defs>
  <g transform="translate(100 100) scale(${r}) translate(-100 -100)">
    <circle cx="100" cy="100" r="120" fill="url(#glow)"/>
    <path d="M8 100 A92 92 0 0 1 192 100 Z" fill="url(#top)"/>
    <path d="M8 100 A92 92 0 0 0 192 100 Z" fill="url(#bot)"/>
    <g clip-path="url(#c)"><ellipse cx="68" cy="46" rx="44" ry="26" transform="rotate(-28 68 46)" fill="url(#spec)"/><rect x="6" y="92" width="188" height="16" fill="#14141b"/></g>
    <circle cx="100" cy="100" r="27" fill="#14141b"/><circle cx="100" cy="100" r="19" fill="#f2f3f7"/>
    <circle cx="100" cy="100" r="91" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/>
  </g>`

import { VARIANTS } from './icon-variants.mjs'
/** Variante retenue par l'utilisateur : A (symbole de l'onglet en trait clair sur fond graphite) */
const ICON_VARIANT = process.env.ICON_VARIANT ?? 'A'
const icon = () => VARIANTS[ICON_VARIANT]
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${ball(1).replace(/<circle cx="100" cy="100" r="120" fill="url\(#glow\)"\/>/, '')}</svg>`

writeFileSync('public/favicon.svg', favicon)

const browser = await chromium.launch()
const page = await browser.newPage()
const out = [
  ['public/apple-touch-icon.png', 180, 0.68],
  ['public/icon-192.png', 192, 0.68],
  ['public/icon-512.png', 512, 0.68],
  ['public/icon-512-maskable.png', 512, 0.55],
]
for (const [file, size, scale] of out) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${icon()}`)
  await page.screenshot({ path: file, omitBackground: false })
  console.log('ok', file)
}
await browser.close()
