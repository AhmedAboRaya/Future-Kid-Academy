import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'

const distSrc = resolve(import.meta.dirname, '../dist/server.js')
const rootIndex = resolve(import.meta.dirname, '../index.js')

copyFileSync(distSrc, rootIndex)
console.log('[bundle] Successfully copied dist/server.js to index.js as Vercel entrypoint')
