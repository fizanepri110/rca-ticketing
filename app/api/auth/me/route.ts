import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'

// GET /api/auth/me — utilisateur connecté (ou 401)
export async function GET() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
  return NextResponse.json({ id: session.sub, name: session.name, role: session.role })
}
