import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const distSrc = resolve(import.meta.dirname, '../dist/server.js')
const apiDest = resolve(import.meta.dirname, '../api/index.js')
const srcDir = resolve(import.meta.dirname, '../src')

mkdirSync(dirname(apiDest), { recursive: true })
copyFileSync(distSrc, apiDest)
console.log('[bundle] Copied bundled dist/server.js to api/index.js')

// When building on Vercel, remove the raw TypeScript src folder so Vercel
// does not try to package unbundled .ts files as broken individual lambdas.
if (process.env.VERCEL) {
  rmSync(srcDir, { recursive: true, force: true })
  console.log('[bundle] Cleaned up src/ for clean Vercel serverless packaging')
}
