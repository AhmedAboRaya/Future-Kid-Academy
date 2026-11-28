import { ERROR_CODES } from '@fk/shared'
import type { RequestHandler } from 'express'
import type { Redis } from 'ioredis'
import { AppError } from '../http/errors'

export type Hit = { count: number; retryAfterSeconds: number }

/**
 * Fixed-window counters in Redis. Atomic (Lua; works on Redis 5 as well, unlike
 * `PEXPIRE ... NX`). If Redis is unreachable the caller gets an UNAVAILABLE error:
 * authentication endpoints fail closed rather than run without brute-force
 * protection (ADR-035).
 */
export type RateLimiter = {
  /** Counts one event and returns the window state. */
  hit: (key: string, windowSeconds: number) => Promise<Hit>
  /** Current count without counting. */
  peek: (key: string) => Promise<Hit>
  reset: (key: string) => Promise<void>
}

const HIT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); ttl = tonumber(ARGV[1]) end
return {count, ttl}
`

export function unavailable(): AppError {
  return new AppError(503, ERROR_CODES.UNAVAILABLE, 'Service temporarily unavailable')
}

export function createRateLimiter(redis: Redis, prefix: string): RateLimiter {
  const k = (key: string) => `${prefix}:rl:${key}`
  const wrap = async <T>(job: () => Promise<T>): Promise<T> => {
    try {
      return await job()
    } catch {
      throw unavailable()
    }
  }
  return {
    hit: (key, windowSeconds) =>
      wrap(async () => {
        const [count, ttl] = (await redis.eval(HIT, 1, k(key), windowSeconds * 1000)) as [
          number,
          number,
        ]
        return { count, retryAfterSeconds: Math.max(1, Math.ceil(ttl / 1000)) }
      }),
    peek: (key) =>
      wrap(async () => {
        const [value, ttl] = await Promise.all([redis.get(k(key)), redis.pttl(k(key))])
        return {
          count: value ? Number(value) : 0,
          retryAfterSeconds: Math.max(1, Math.ceil(ttl / 1000)),
        }
      }),
    reset: (key) =>
      wrap(async () => {
        await redis.del(k(key))
      }),
  }
}

export function tooManyRequests(retryAfterSeconds: number): AppError {
  const error = new AppError(429, ERROR_CODES.RATE_LIMITED, 'Too many attempts. Try again later.')
  error.retryAfterSeconds = retryAfterSeconds
  return error
}

/** Per-address limit for a whole router. */
export function ipRateLimit(
  limiter: RateLimiter,
  name: string,
  limit: number,
  windowSeconds: number,
): RequestHandler {
  return (req, _res, next) => {
    limiter
      .hit(`${name}:ip:${req.ip ?? 'unknown'}`, windowSeconds)
      .then((hit) => {
        if (hit.count > limit) {
          throw tooManyRequests(hit.retryAfterSeconds)
        }
        next()
      })
      .catch(next)
  }
}
