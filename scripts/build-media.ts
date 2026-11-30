/**
 * Médias complémentaires de la fiche (étape 4), servis par l'appli elle-même :
 *
 *   public/img/v/<jeu>/<id>.webp     sprite propre à chaque jeu (et /s/ pour le shiny)
 *   public/img/a/<jeu>/<id>.gif|png  sprite animé d'origine (GIF ou PNG animé, déjà compact) (et /s/)
 *   public/img/form/<idForme>.webp   formes cosmétiques (Zarbi, Prismillon…) (et /s/)
 *   public/audio/latest/<id>.m4a     cri actuel (AAC, lisible par Safari)
 *   public/audio/legacy/<id>.m4a     cri d'origine (8 bits) quand il existe
 *
 * Sources figées : PokeAPI/sprites et PokeAPI/cries (data/source.json).
 * La liste des fichiers vient de l'arborescence git (clone léger, sans contenu), ce qui évite
 * des milliers de requêtes inutiles. Un fichier déjà converti n'est jamais retéléchargé.
 * Produit public/data/media.json : ce qui existe pour chaque Pokémon.
 *
 * Usage : node scripts/build-media.ts   (après scripts/build-data.ts)
 */
import { execFile, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import sharp from 'sharp'

const run = promisify(execFile)
const ROOT = process.cwd()
const SOURCE = JSON.parse(readFileSync(join(ROOT, 'data/source.json'), 'utf8'))
const CACHE = join(ROOT, '.cache')
const IMG = join(ROOT, 'public/img')
const AUDIO = join(ROOT, 'public/audio')
const CONCURRENCY = 24

/**
 * Jeux de sprites. `vgs` : groupes de versions qui affichent ce jeu de sprites.
 * `pixel` : sprites en pixels (agrandis sans lissage dans l'appli).
 */
type SpriteSet = { key: string; label: string; dir: string; shiny?: string; anim?: string; animShiny?: string; staticExt?: string[]; vgs: string[]; pixel: boolean }
const V = 'versions'
const SETS: SpriteSet[] = [
  { key: 'red-blue', label: 'Rouge / Bleu', dir: `${V}/generation-i/red-blue/transparent`, vgs: ['red-blue'], pixel: true },
  { key: 'yellow', label: 'Jaune', dir: `${V}/generation-i/yellow/transparent`, vgs: ['yellow'], pixel: true },
  { key: 'gold', label: 'Or', dir: `${V}/generation-ii/gold/transparent`, shiny: `${V}/generation-ii/gold/transparent/shiny`, vgs: ['gold-silver'], pixel: true },
  { key: 'silver', label: 'Argent', dir: `${V}/generation-ii/silver/transparent`, shiny: `${V}/generation-ii/silver/transparent/shiny`, vgs: [], pixel: true },
  {
    key: 'crystal', label: 'Cristal', dir: `${V}/generation-ii/crystal/transparent`, shiny: `${V}/generation-ii/crystal/transparent/shiny`,
    anim: `${V}/generation-ii/crystal/animated`, animShiny: `${V}/generation-ii/crystal/animated/shiny`, vgs: ['crystal'], pixel: true,
  },
  { key: 'ruby-sapphire', label: 'Rubis / Saphir', dir: `${V}/generation-iii/ruby-sapphire`, shiny: `${V}/generation-iii/ruby-sapphire/shiny`, vgs: ['ruby-sapphire'], pixel: true },
  {
    key: 'emerald', label: 'Émeraude', dir: `${V}/generation-iii/emerald`, shiny: `${V}/generation-iii/emerald/shiny`,
    anim: `${V}/generation-iii/emerald/animated`, animShiny: `${V}/generation-iii/emerald/animated/shiny`, vgs: ['emerald'], pixel: true,
  },
  { key: 'firered-leafgreen', label: 'Rouge Feu / Vert Feuille', dir: `${V}/generation-iii/firered-leafgreen`, shiny: `${V}/generation-iii/firered-leafgreen/shiny`, vgs: ['firered-leafgreen'], pixel: true },
  {
    key: 'diamond-pearl', label: 'Diamant / Perle', dir: `${V}/generation-iv/diamond-pearl`, shiny: `${V}/generation-iv/diamond-pearl/shiny`,
    anim: `${V}/generation-iv/diamond-pearl/animated`, animShiny: `${V}/generation-iv/diamond-pearl/animated/shiny`, vgs: ['diamond-pearl'], pixel: true,
  },
  {
    key: 'platinum', label: 'Platine', dir: `${V}/generation-iv/platinum`, shiny: `${V}/generation-iv/platinum/shiny`,
    anim: `${V}/generation-iv/platinum/animated`, animShiny: `${V}/generation-iv/platinum/animated/shiny`, vgs: ['platinum'], pixel: true,
  },
  {
    key: 'heartgold-soulsilver', label: 'HeartGold / SoulSilver', dir: `${V}/generation-iv/heartgold-soulsilver`, shiny: `${V}/generation-iv/heartgold-soulsilver/shiny`,
    anim: `${V}/generation-iv/heartgold-soulsilver/animated`, animShiny: `${V}/generation-iv/heartgold-soulsilver/animated/shiny`, vgs: ['heartgold-soulsilver'], pixel: true,
  },
  {
    key: 'black-white', label: 'Noir / Blanc', dir: `${V}/generation-v/black-white`, shiny: `${V}/generation-v/black-white/shiny`,
    anim: `${V}/generation-v/black-white/animated`, animShiny: `${V}/generation-v/black-white/animated/shiny`, vgs: ['black-white', 'black-2-white-2'], pixel: true,
  },
  { key: 'x-y', label: 'X / Y', dir: `${V}/generation-vi/x-y`, shiny: `${V}/generation-vi/x-y/shiny`, vgs: ['x-y'], pixel: false },
  { key: 'omega-ruby-alpha-sapphire', label: 'Rubis Oméga / Saphir Alpha', dir: `${V}/generation-vi/omega-ruby-alpha-sapphire`, shiny: `${V}/generation-vi/omega-ruby-alpha-sapphire/shiny`, vgs: ['omega-ruby-alpha-sapphire'], pixel: false },
  // Ces deux jeux n'ont que de très lourds GIF animés (plus de 2 Mo chacun) : on garde la première image, en WebP
  { key: 'ultra-sun-ultra-moon', label: 'Soleil / Lune, Ultra-Soleil / Ultra-Lune', dir: `${V}/generation-vii/ultra-sun-ultra-moon`, shiny: `${V}/generation-vii/ultra-sun-ultra-moon/shiny`, staticExt: ['gif'], vgs: ['sun-moon', 'ultra-sun-ultra-moon'], pixel: false },
  { key: 'lets-go-pikachu-lets-go-eevee', label: "Let's Go Pikachu / Évoli", dir: `${V}/generation-vii/lets-go-pikachu-lets-go-eevee`, shiny: `${V}/generation-vii/lets-go-pikachu-lets-go-eevee/shiny`, staticExt: ['gif'], vgs: ['lets-go-pikachu-lets-go-eevee'], pixel: false },
  { key: 'sword-shield', label: 'Épée / Bouclier', dir: `${V}/generation-viii/sword-shield`, shiny: `${V}/generation-viii/sword-shield/shiny`, vgs: ['sword-shield', 'the-isle-of-armor', 'the-crown-tundra'], pixel: false },
  { key: 'brilliant-diamond-shining-pearl', label: 'Diamant Étincelant / Perle Scintillante', dir: `${V}/generation-viii/brilliant-diamond-shining-pearl`, shiny: `${V}/generation-viii/brilliant-diamond-shining-pearl/shiny`, vgs: ['brilliant-diamond-shining-pearl'], pixel: false },
  { key: 'legends-arceus', label: 'Légendes Pokémon : Arceus', dir: `${V}/generation-viii/legends-arceus`, shiny: `${V}/generation-viii/legends-arceus/shiny`, vgs: ['legends-arceus'], pixel: false },
  { key: 'scarlet-violet', label: 'Écarlate / Violet', dir: `${V}/generation-ix/scarlet-violet`, shiny: `${V}/generation-ix/scarlet-violet/shiny`, vgs: ['scarlet-violet', 'the-teal-mask', 'the-indigo-disk'], pixel: false },
  { key: 'legends-za', label: 'Légendes Pokémon : Z-A', dir: `${V}/generation-ix/legends-za`, shiny: `${V}/generation-ix/legends-za/shiny`, vgs: ['legends-za', 'mega-dimension'], pixel: false },
  { key: 'champions', label: 'Pokémon Champions', dir: `${V}/generation-ix/champions`, shiny: `${V}/generation-ix/champions/shiny`, vgs: ['champions'], pixel: false },
  // Modèles 3D animés (Pokémon Showdown) : animation par défaut des jeux récents
  { key: 'showdown', label: 'Modèle 3D animé', dir: '', anim: 'other/showdown', animShiny: 'other/showdown/shiny', vgs: [], pixel: false },
]

// ---------------------------------------------------------------- Arborescences git

/** Liste des fichiers d'un dépôt au commit figé, sans télécharger leur contenu. */
function repoTree(name: string, repo: string, commit: string, prefix: string): Set<string> {
  const dir = join(CACHE, name)
  if (!existsSync(join(dir, '.git')) && !existsSync(join(dir, 'HEAD'))) {
    mkdirSync(CACHE, { recursive: true })
    execFileSync('git', ['clone', '--quiet', '--depth', '1', '--filter=blob:none', '--no-checkout', repo, dir], { stdio: 'inherit' })
  }
  try {
    execFileSync('git', ['-C', dir, 'cat-file', '-e', `${commit}^{tree}`], { stdio: 'ignore' })
  } catch {
    execFileSync('git', ['-C', dir, 'fetch', '--quiet', '--depth', '1', '--filter=blob:none', 'origin', commit], { stdio: 'inherit' })
  }
  const out = execFileSync('git', ['-C', dir, 'ls-tree', '-r', '--name-only', commit, prefix], { maxBuffer: 64 * 1024 * 1024 }).toString()
  return new Set(out.split('\n').filter(Boolean))
}

// ---------------------------------------------------------------- Téléchargement et conversion

async function download(url: string): Promise<Buffer | null> {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url)
      if (res.status === 404) return null
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return Buffer.from(await res.arrayBuffer())
    } catch (e) {
      if (attempt === 3) throw e
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt))
    }
  }
  return null
}

type Job = { url: string; out: string; kind: 'pixel' | 'render' | 'copy' | 'audio' }

async function convert(job: Job): Promise<boolean> {
  if (existsSync(job.out) && statSync(job.out).size > 0) return true
  const data = await download(job.url)
  if (!data) return false
  mkdirSync(join(job.out, '..'), { recursive: true })
  if (job.kind === 'audio') {
    const tmp = join(tmpdir(), `cry-${process.pid}-${Math.random().toString(36).slice(2)}.ogg`)
    writeFileSync(tmp, data)
    await run('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-vn', '-ac', '1', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', job.out])
    return true
  }
  if (job.kind === 'copy') {
    // Animations : GIF / PNG animé d'origine, plus légers qu'une reconversion
    writeFileSync(job.out, data)
    return true
  }
  let img = sharp(data).trim({ threshold: 1 })
  if (job.kind === 'render') img = img.resize(192, 192, { fit: 'inside', withoutEnlargement: true })
  const options = job.kind === 'pixel' ? { lossless: true, effort: 5 } : { quality: 82, effort: 5, alphaQuality: 90 }
  await img.webp(options).toFile(job.out)
  return true
}

async function runAll(jobs: Job[], label: string) {
  const queue = [...jobs]
  let done = 0
  let failed = 0
  const t0 = Date.now()
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (queue.length) {
        const job = queue.shift()!
        try {
          if (!(await convert(job))) failed++
        } catch (e) {
          failed++
          console.warn(`  échec : ${job.url} (${(e as Error).message})`)
        }
        if (++done % 1000 === 0) console.log(`  ${label} : ${done}/${jobs.length}`)
      }
    }),
  )
  console.log(`${label} : ${jobs.length - failed}/${jobs.length} en ${((Date.now() - t0) / 1000).toFixed(0)} s`)
}

// ---------------------------------------------------------------- Construction

async function main() {
  const core = JSON.parse(readFileSync(join(ROOT, 'public/data/core.json'), 'utf8'))
  const pokemonIds = new Set<number>(core.pokemon.map((p: { id: number }) => p.id))
  const spriteBase = `https://raw.githubusercontent.com/PokeAPI/sprites/${SOURCE.sprites.commit}/sprites/pokemon`
  const cryBase = `https://raw.githubusercontent.com/PokeAPI/cries/${SOURCE.cries.commit}/cries/pokemon`

  console.log('Lecture des arborescences des sources…')
  const sprites = repoTree('sprites', SOURCE.sprites.repo, SOURCE.sprites.commit, 'sprites/pokemon')
  const cries = repoTree('cries', SOURCE.cries.repo, SOURCE.cries.commit, 'cries/pokemon')

  /** Identifiants des Pokémon présents dans un dossier (fichiers nommés <id>.<ext>). */
  const idsIn = (dir: string, ext: string[]) => {
    const ids: number[] = []
    for (const id of pokemonIds) if (ext.some((e) => sprites.has(`sprites/pokemon/${dir}/${id}.${e}`))) ids.push(id)
    return ids.sort((a, b) => a - b)
  }
  const extOf = (dir: string, id: number, ext: string[]) => ext.find((e) => sprites.has(`sprites/pokemon/${dir}/${id}.${e}`))!

  const manifest: {
    sets: { key: string; label: string; vgs: string[]; pixel: boolean; animExt?: string; front: number[]; shiny: number[]; anim: number[]; animShiny: number[]; bytes?: number }[]
    forms: number[]
    formsShiny: number[]
    cries: { latest: number[]; legacy: number[]; bytes?: number }
  } = { sets: [], forms: [], formsShiny: [], cries: { latest: [], legacy: [] } }

  const jobs: Job[] = []
  const STATIC = ['png', 'webp']
  for (const set of SETS) {
    const entry = { key: set.key, label: set.label, vgs: set.vgs, pixel: set.pixel, animExt: undefined as string | undefined, front: [] as number[], shiny: [] as number[], anim: [] as number[], animShiny: [] as number[] }
    const add = (dir: string | undefined, out: string, kind: Job['kind'], list: number[], ext: string[]) => {
      if (dir === undefined) return
      for (const id of idsIn(dir, ext)) {
        const srcExt = extOf(dir, id, ext)
        const outExt = kind === 'copy' ? srcExt : 'webp'
        if (kind === 'copy') entry.animExt = srcExt
        list.push(id)
        jobs.push({ url: `${spriteBase}/${dir}/${id}.${srcExt}`, out: join(IMG, out, `${id}.${outExt}`), kind })
      }
    }
    if (set.dir) {
      add(set.dir, `v/${set.key}`, set.pixel ? 'pixel' : 'render', entry.front, set.staticExt ?? STATIC)
      add(set.shiny, `v/${set.key}/s`, set.pixel ? 'pixel' : 'render', entry.shiny, set.staticExt ?? STATIC)
    }
    add(set.anim, `a/${set.key}`, 'copy', entry.anim, ['gif', 'png'])
    add(set.animShiny, `a/${set.key}/s`, 'copy', entry.animShiny, ['gif', 'png'])
    manifest.sets.push(entry)
  }

  // Formes cosmétiques : sprites/pokemon/<idPokémon>-<forme>.png
  for (const f of core.forms as { id: number; p: number; fk?: string; def?: boolean }[]) {
    if (f.def || !f.fk) continue
    const file = `${f.p}-${f.fk}.png`
    if (sprites.has(`sprites/pokemon/${file}`)) {
      manifest.forms.push(f.id)
      jobs.push({ url: `${spriteBase}/${file}`, out: join(IMG, 'form', `${f.id}.webp`), kind: 'render' })
    }
    if (sprites.has(`sprites/pokemon/shiny/${file}`)) {
      manifest.formsShiny.push(f.id)
      jobs.push({ url: `${spriteBase}/shiny/${file}`, out: join(IMG, 'form/s', `${f.id}.webp`), kind: 'render' })
    }
  }

  // Cris
  for (const kind of ['latest', 'legacy'] as const) {
    for (const id of [...pokemonIds].sort((a, b) => a - b)) {
      if (!cries.has(`cries/pokemon/${kind}/${id}.ogg`)) continue
      manifest.cries[kind].push(id)
      jobs.push({ url: `${cryBase}/${kind}/${id}.ogg`, out: join(AUDIO, kind, `${id}.m4a`), kind: 'audio' })
    }
  }

  console.log(`${jobs.length} médias à préparer (les fichiers déjà convertis sont ignorés)`)
  await runAll(jobs.filter((j) => j.kind !== 'audio'), 'Sprites')
  await runAll(jobs.filter((j) => j.kind === 'audio'), 'Cris')

  // On ne garde dans le manifeste que ce qui a réellement été produit
  const exists = (p: string) => existsSync(p)
  for (const set of manifest.sets) {
    set.front = set.front.filter((id) => exists(join(IMG, `v/${set.key}`, `${id}.webp`)))
    set.shiny = set.shiny.filter((id) => exists(join(IMG, `v/${set.key}/s`, `${id}.webp`)))
    set.anim = set.anim.filter((id) => exists(join(IMG, `a/${set.key}`, `${id}.${set.animExt}`)))
    set.animShiny = set.animShiny.filter((id) => exists(join(IMG, `a/${set.key}/s`, `${id}.${set.animExt}`)))
  }
  manifest.forms = manifest.forms.filter((id) => exists(join(IMG, 'form', `${id}.webp`)))
  manifest.formsShiny = manifest.formsShiny.filter((id) => exists(join(IMG, 'form/s', `${id}.webp`)))
  manifest.cries.latest = manifest.cries.latest.filter((id) => exists(join(AUDIO, 'latest', `${id}.m4a`)))
  manifest.cries.legacy = manifest.cries.legacy.filter((id) => exists(join(AUDIO, 'legacy', `${id}.m4a`)))
  // Poids réels, pour annoncer la taille d'un téléchargement hors ligne
  const size = (p: string) => (existsSync(p) ? statSync(p).size : 0)
  for (const set of manifest.sets) {
    set.bytes =
      set.front.reduce((n, id) => n + size(join(IMG, `v/${set.key}`, `${id}.webp`)), 0) +
      set.shiny.reduce((n, id) => n + size(join(IMG, `v/${set.key}/s`, `${id}.webp`)), 0) +
      set.anim.reduce((n, id) => n + size(join(IMG, `a/${set.key}`, `${id}.${set.animExt}`)), 0) +
      set.animShiny.reduce((n, id) => n + size(join(IMG, `a/${set.key}/s`, `${id}.${set.animExt}`)), 0)
  }
  manifest.cries.bytes =
    manifest.cries.latest.reduce((n, id) => n + size(join(AUDIO, 'latest', `${id}.m4a`)), 0) +
    manifest.cries.legacy.reduce((n, id) => n + size(join(AUDIO, 'legacy', `${id}.m4a`)), 0)
  writeFileSync(join(ROOT, 'public/data/media.json'), JSON.stringify(manifest))

  const count = manifest.sets.reduce((n, s) => n + s.front.length + s.shiny.length + s.anim.length + s.animShiny.length, 0)
  console.log(`\nMédias : ${count} sprites de jeux, ${manifest.forms.length} formes, ${manifest.cries.latest.length} cris (${manifest.cries.legacy.length} d'origine)`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
