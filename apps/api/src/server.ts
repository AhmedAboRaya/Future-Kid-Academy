import { createDatabase } from '@fk/db'
import { createApp, createServices } from './app'
import { loadConfig } from './config'
import { createLogger, createRedis } from '@fk/node'

function main() {
  let config
  try {
    config = loadConfig()
  } catch (err) {
    // Logger is not configured yet; write the reason and refuse to start.
    process.stderr.write(`[api] ${(err as Error).message}\n`)
    process.exit(1)
  }

  const logger = createLogger(config.LOG_LEVEL, 'api')
  const db = createDatabase({
    connectionString: config.DATABASE_URL,
    max: config.DATABASE_POOL_MAX,
    applicationName: 'fk-api',
  })
  const redis = createRedis(config.REDIS_URL, 'fk-api')
  const services = createServices({ config, logger, db, redis })
  const app = createApp({ config, logger, db, redis }, { services })

  const server = app.listen(config.PORT, () => {
    logger.info({ port: config.PORT, appEnv: config.APP_ENV }, 'api listening')
  })
  // Keep-alive longer than the proxy's so Caddy never reuses a closed socket.
  server.keepAliveTimeout = 65_000

  let stopping = false
  const shutdown = (signal: string) => {
    if (stopping) return
    stopping = true
    logger.info({ signal }, 'shutting down')
    const force = setTimeout(() => process.exit(1), 10_000)
    force.unref()
    server.close(() => {
      void Promise.allSettled([
        services.auth.idle(),
        services.close(),
        db.close(),
        redis.quit(),
      ]).then(() => process.exit(0))
    })
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
}

main()
