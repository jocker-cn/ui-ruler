import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { zipSync, unzipSync } from 'fflate'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'))
const scripts = [manifest.background.service_worker, 'ruler.js']
for (const script of scripts) execFileSync(process.execPath, ['--check', script], { stdio: 'inherit' })
await import('./build.mjs')

const names = ['manifest.json', ...scripts, 'index.html']
const files = Object.fromEntries(names.map(name => [name, readFileSync(name)]))
const zip = zipSync(files)
const extracted = unzipSync(zip)
for (const name of names) {
  if (!files[name].equals(extracted[name])) throw new Error('ZIP verification failed for ' + name)
}
writeFileSync('ui-ruler.zip', zip)
console.log(`UI Ruler ${manifest.version} → ui-ruler.zip (${zip.length} bytes)`)

if (process.argv.includes('--crx')) {
  const { packCrx } = await import('./pack-crx.mjs')
  packCrx(files)
}
