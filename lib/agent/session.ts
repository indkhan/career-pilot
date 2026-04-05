import { redis } from '@/lib/redis/client'
import { type SessionState } from '@/lib/types'

const SESSION_TTL_SECONDS = 60 * 60 * 24  // 24 hours

function key(sessionId: string) {
  return `session:${sessionId}`
}

export async function createSession(
  sessionId: string,
  data: SessionState
): Promise<void> {
  await redis.set(key(sessionId), JSON.stringify(data), { ex: SESSION_TTL_SECONDS })
}

export async function getSession(sessionId: string): Promise<SessionState | null> {
  const raw = await redis.get<string>(key(sessionId))
  if (!raw) return null
  return typeof raw === 'string' ? JSON.parse(raw) : (raw as SessionState)
}

export async function updateSession(
  sessionId: string,
  patch: Partial<SessionState>
): Promise<SessionState | null> {
  const current = await getSession(sessionId)
  if (!current) return null
  const updated: SessionState = { ...current, ...patch }
  await redis.set(key(sessionId), JSON.stringify(updated), { ex: SESSION_TTL_SECONDS })
  return updated
}

export async function deleteSession(sessionId: string): Promise<void> {
  await redis.del(key(sessionId))
}
