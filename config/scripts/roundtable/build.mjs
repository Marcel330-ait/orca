import { resolve } from 'node:path'
import { build as bundle } from 'esbuild'
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const root = resolve(import.meta.dirname, '../../..')
const outDir = resolve(root, 'out/roundtable')
await bundle({
  entryPoints: { desktop: 'src/main/roundtable/desktop.ts', preload: 'src/preload/roundtable.ts' },
  absWorkingDir: root,
  outdir: outDir,
  outExtension: { '.js': '.cjs' },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  packages: 'external',
  target: 'node24'
})
await build({
  root: resolve(root, 'src/renderer/roundtable'),
  base: './',
  configFile: false,
  publicDir: false,
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': resolve(root, 'src/renderer/src') } },
  build: { outDir: resolve(outDir, 'renderer'), emptyOutDir: true, target: 'chrome140' }
})
