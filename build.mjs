import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const bundle = await build({
  entryPoints: ['src/main.js'],
  bundle: true, minify: true, write: false, target: 'es2020'
})
const template = await readFile('src/index.html', 'utf8')
const html = template.replace('/* scene */', () => bundle.outputFiles[0].text)
const license = await readFile('node_modules/three/LICENSE', 'utf8')
await mkdir('docs', { recursive: true })
await writeFile('Fraero.html', html)
await writeFile('docs/index.html', html.replace('</html>', () => `<!--\n${license}\n-->\n</html>`))
