import express from 'express'
import handler from './dist/server.js'

const app = express()

app.use((req, res) => {
  return handler(req, res)
})

export default app
