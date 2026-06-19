import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import { type JWTPayload, type UserRole } from '@/types'

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? 'dev_secret_change_in_production'
)
const COOKIE_NAME = 'rca_token'
const EXPIRES_IN = '7d'

// ── Création du token ──────────────────────────────────────────────────────

export async function signToken(payload: Omit<JWTPayload, 'iat' | 'exp'>): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(EXPIRES_IN)
    .sign(SECRET)
}

// ── Vérification ──────────────────────────────────────────────────────────

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET)
    return payload as unknown as JWTPayload
  } catch {
    return null
  }
}

// ── Lecture depuis les cookies (Server Component / API Route) ─────────────

export async function getSession(): Promise<JWTPayload | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(COOKIE_NAME)?.value
  if (!token) return null
  return verifyToken(token)
}

// ── Utilitaires de rôle ────────────────────────────────────────────────────

export function requireRole(session: JWTPayload | null, ...roles: UserRole[]): boolean {
  if (!session) return false
  return roles.includes(session.role)
}

export { COOKIE_NAME }
