/**
 * Mise à jour hebdomadaire de l'onglet Champions (workflow « champions-weekly », dimanche soir) :
 * avance le commit Showdown figé dans data/source.json au dernier commit publié (règlements, attaques, talents,
 * objets de Champions). La méta suit avec « npm run meta -- --auto » (dernières statistiques Smogon, tournois
 * Limitless du règlement en vigueur). Usage : node scripts/weekly-champions.ts
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const file = 'data/source.json'
const source = JSON.parse(readFileSync(file, 'utf8'))
const latest = execFileSync('git', ['ls-remote', source.showdown.repo, 'refs/heads/master']).toString().split(/\s/)[0]
if (!/^[0-9a-f]{40}$/.test(latest)) throw new Error(`Commit Showdown illisible : ${latest}`)
if (latest === source.showdown.commit) console.log(`Showdown : déjà à jour (${latest.slice(0, 7)})`)
else {
  console.log(`Showdown : ${source.showdown.commit.slice(0, 7)} → ${latest.slice(0, 7)}`)
  source.showdown.commit = latest
  writeFileSync(file, JSON.stringify(source, null, 2) + '\n')
}
