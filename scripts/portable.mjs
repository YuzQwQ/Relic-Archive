import { readFile, writeFile, copyFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

// Opening a local ES module via file:// is blocked by most browsers. Use
// one deferred classic script and relative URLs in the downloadable edition.
const outDir = 'dist-portable'
await build({
  configFile: false,
  base: './',
  plugins: [
    react(),
    {
      name: 'portable-html',
      transformIndexHtml: {
        order: 'post',
        handler: html => html
          .replace('<script type="module" crossorigin', '<script defer')
          .replace('<link rel="stylesheet" crossorigin', '<link rel="stylesheet"'),
      },
    },
  ],
  build: {
    outDir,
    modulePreload: false,
    // The offline edition includes React and styles in the same local file.
    chunkSizeWarningLimit: 1024,
    rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
  },
})

const require = createRequire(import.meta.url)
const reactDomRequire = createRequire(require.resolve('react-dom'))
const notices = []
for (const name of ['react', 'react-dom', 'scheduler', 'lucide-react']) {
  const resolver = name === 'scheduler' ? reactDomRequire : require
  const folder = dirname(resolver.resolve(name + '/package.json'))
  notices.push(name + '\n\n' + await readFile(join(folder, 'LICENSE'), 'utf8'))
}
notices.push('Pixel Floating Text\n\n' + await readFile('resources/PixelFloatingText/LICENSE.txt', 'utf8'))
await writeFile(join(outDir, 'THIRD-PARTY-NOTICES.txt'), notices.join('\n\n'))
await copyFile('scripts/PLAY.txt', join(outDir, 'PLAY.txt'))
