import { readFileSync, writeFileSync } from 'node:fs'

const code = readFileSync('ruler.js', 'utf8')
const template = readFileSync('demo.template.html', 'utf8')
const page = template.replace('BOOKMARK', () => 'javascript:' + encodeURIComponent(code))
writeFileSync('index.html', page)
if (process.argv.includes('--legacy')) writeFileSync('安装标尺.html', page)
