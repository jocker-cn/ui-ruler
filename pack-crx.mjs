import { execFileSync } from 'node:child_process'
import { generateKeyPairSync } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { unzipSync } from 'fflate'

export function packCrx(files) {
  const env = process.env
  const chrome = env.CHROME_PATH || [
    ...[env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA]
      .filter(Boolean).map(base => join(base, 'Google/Chrome/Application/chrome.exe')),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium'
  ].find(path => existsSync(path))
  if (!chrome) throw new Error('Set CHROME_PATH to the Chrome executable.')

  const keyDir = join(homedir(), '.ui-ruler')
  const key = join(keyDir, 'ui-ruler.pem')
  if (!existsSync(key)) {
    mkdirSync(keyDir, { recursive: true, mode: 0o700 })
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
    writeFileSync(key, privateKey.export({ type: 'pkcs8', format: 'pem' }), { flag: 'wx', mode: 0o600 })
    console.log('Back up this private signing key securely. Do not share it.', key)
  }

  const temp = mkdtempSync(join(tmpdir(), 'ui-ruler-'))
  try {
    const folder = join(temp, 'extension')
    mkdirSync(folder)
    for (const [name, data] of Object.entries(files)) writeFileSync(join(folder, name), data)
    execFileSync(chrome, [
      '--no-first-run', '--no-default-browser-check', '--no-message-box',
      '--user-data-dir=' + join(temp, 'profile'),
      '--pack-extension=' + folder, '--pack-extension-key=' + key
    ], { windowsHide: true, timeout: 30000 })
    const crx = readFileSync(folder + '.crx')
    if (crx.toString('ascii', 0, 4) !== 'Cr24' || crx.readUInt32LE(4) !== 3)
      throw new Error('Chrome did not produce a CRX3 package.')
    const entries = unzipSync(crx.subarray(12 + crx.readUInt32LE(8)))
    for (const [name, data] of Object.entries(files)) {
      if (!data.equals(entries[name])) throw new Error('CRX verification failed for ' + name)
    }
    writeFileSync('ui-ruler.crx', crx)
    console.log(`ui-ruler.crx (${crx.length} bytes)`)
  } finally {
    rmSync(temp, { recursive: true, force: true, maxRetries: 3 })
  }
}
