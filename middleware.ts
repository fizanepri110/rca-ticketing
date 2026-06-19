import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { verifyToken } from '@/lib/auth'

// Routes protégées et les rôles autorisés
const PROTECTED_ROUTES: Record<string, string[]> = {
  '/dashboard': ['ORGANIZER'],
  '/scanner': ['CONTROLLER', 'ORGANIZER'],
  '/api/events': ['ORGANIZER'],           // POST/PUT/DELETE → protégé
  '/api/scan': ['CONTROLLER', 'ORGANIZER'],
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Trouver si la route est protégée
  const matchedRoute = Object.keys(PROTECTED_ROUTES).find((route) =>
    pathname.startsWith(route)
  )

  if (!matchedRoute) return NextResponse.next()

  // Les GET publics sur /api/events sont autorisés
  if (pathname.startsWith('/api/events') && request.method === 'GET') {
    return NextResponse.next()
  }

  const token = request.cookies.get('rca_token')?.value

  if (!token) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    }
    return NextResponse.redirect(new URL('/auth/login', request.url))
  }

  const payload = await verifyToken(token)

  if (!payload) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Token invalide ou expiré' }, { status: 401 })
    }
    const response = NextResponse.redirect(new URL('/auth/login', request.url))
    response.cookies.delete('rca_token')
    return response
  }

  const allowedRoles = PROTECTED_ROUTES[matchedRoute]
  if (!allowedRoles.includes(payload.role)) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Accès interdit' }, { status: 403 })
    }
    return NextResponse.redirect(new URL('/', request.url))
  }

  // Injecter le user dans les headers pour les Server Components
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-user-id', payload.sub)
  requestHeaders.set('x-user-role', payload.role)

  return NextResponse.next({ request: { headers: requestHeaders } })
}

export const config = {
  matcher: ['/dashboard/:path*', '/scanner/:path*', '/api/events/:path*', '/api/scan/:path*'],
}
