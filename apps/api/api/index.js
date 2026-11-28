export default async function handler(req, res) {
  try {
    const mod = await import('../dist/server.js')
    const serverHandler = mod.default || mod
    return serverHandler(req, res)
  } catch (err) {
    res.statusCode = 500
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(
      JSON.stringify(
        {
          error: 'Serverless Handler Error',
          message: err?.message || String(err),
          stack: err?.stack || undefined,
        },
        null,
        2,
      ),
    )
  }
}
