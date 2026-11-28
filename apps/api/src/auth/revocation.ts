import type { Redis } from 'ioredis'
import { unavailable } from './rateLimit'

/**
 * Access tokens are short-lived JWTs and cannot be recalled, so ending a session
 * family also leaves a marker here for as long as any of its access tokens could
 * still be valid. If Redis is unreachable the check fails closed (ADR-035).
 */
export type Revocations = {
  revokeFamilies: (familyIds: readonly string[]) => Promise<void>
  isFamilyRevoked: (familyId: string) => Promise<boolean>
}

export function createRevocations(
  redis: Redis,
  prefix: string,
  accessTtlSeconds: number,
): Revocations {
  const key = (familyId: string) => `${prefix}:rev:fam:${familyId}`
  // Outlive the longest-lived access token, plus clock-skew slack.
  const ttl = accessTtlSeconds + 60
  return {
    async revokeFamilies(familyIds) {
      if (familyIds.length === 0) return
      try {
        const pipeline = redis.multi()
        for (const id of familyIds) pipeline.set(key(id), '1', 'EX', ttl)
        const result = await pipeline.exec()
        if (!result || result.some(([error]) => error !== null)) throw unavailable()
      } catch {
        throw unavailable()
      }
    },
    async isFamilyRevoked(familyId) {
      try {
        return (await redis.exists(key(familyId))) === 1
      } catch {
        throw unavailable()
      }
    },
  }
}
