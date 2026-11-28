import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'

const distSrc = resolve(import.meta.dirname, '../dist/server.js')
const appJs = resolve(import.meta.dirname, '../app.js')
const indexJs = resolve(import.meta.dirname, '../index.js')

copyFileSync(distSrc, appJs)
copyFileSync(distSrc, indexJs)
console.log('[bundle] Copied bundled dist/server.js to app.js and index.js for Vercel')
