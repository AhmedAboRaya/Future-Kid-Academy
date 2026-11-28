import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const src = resolve(import.meta.dirname, '../dist/server.js')
const dest = resolve(import.meta.dirname, '../api/index.js')

mkdirSync(dirname(dest), { recursive: true })
copyFileSync(src, dest)
console.log('[bundle] Successfully copied dist/server.js to api/index.js for Vercel Serverless')
