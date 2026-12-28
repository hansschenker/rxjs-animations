import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
const read = path => readFile(path, 'utf8')
const { outputFiles } = await build({
  entryPoints: ['src/lab.ts'], bundle: true, minify: true, platform: 'browser',
  format: 'iife', target: 'es2022', write: false, legalComments: 'inline'
})
const script = outputFiles[0].text.replaceAll('</script', '<\\/script')
const licenses = [
  'Bundled and minified for offline use. RxJS 7.8.2, Apache-2.0.',
  await read('node_modules/rxjs/LICENSE.txt'),
  'tslib 2.8.1', await read('node_modules/tslib/CopyrightNotice.txt')
].join('\n')
const css = await read('src/lab.css')
const html = (await read('src/lab.html'))
  .replace('/*STYLE*/', () => css)
  .replace('/*BUNDLE*/', () => script)
  .replace('</html>', () => '<!--\n' + licenses.replaceAll('--','–') + '\n-->\n</html>')
await writeFile('index.html', html)
