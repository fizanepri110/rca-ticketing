import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { jwtVerify } from 'jose'
import { getJwtSecret } from '@/lib/secrets'

// Routes protégées et les rôles autorisés
const PROTECTED_ROUTES: Record<string, string[]> = {
  '/dashboard': ['ORGANIZER'],
  '/scanner': ['CONTROLLER', 'ORGANIZER'],
  '/api/events': ['ORGANIZER'],
  '/api/controllers': ['ORGANIZER'],
  '/admin': ['ADMIN'],
  '/api/admin': ['ADMIN'],
}

// Vérification JWT inline — compatible Edge Runtime (pas d'import next/headers)
async function verifyJWT(token: string) {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret())
    return payload as { sub: string; role: string; name: string }
  } catch {
    return null
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  const matchedRoute = Object.keys(PROTECTED_ROUTES).find((route) =>
    pathname.startsWith(route)
  )

  if (!matchedRoute) return NextResponse.next()

  // GET publics sur /api/events sont autorisés sans auth
  if (pathname.startsWith('/api/events') && request.method === 'GET') {
    return NextResponse.next()
  }

  const token = request.cookies.get('rca_token')?.value

  if (!token) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    }
    const loginUrl = new URL('/auth/login', request.url)
    loginUrl.searchParams.set('next', pathname)
    return NextResponse.redirect(loginUrl)
  }

  const payload = await verifyJWT(token)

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
    // Un client qui veut organiser : on lui ouvre son espace en un clic
    if (matchedRoute === '/dashboard' && payload.role === 'CLIENT') {
      const url = new URL('/devenir-organisateur', request.url)
      url.searchParams.set('next', pathname)
      return NextResponse.redirect(url)
    }
    return NextResponse.redirect(new URL('/', request.url))
  }

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-user-id', payload.sub)
  requestHeaders.set('x-user-role', payload.role)

  return NextResponse.next({ request: { headers: requestHeaders } })
}

export const config = {
  matcher: ['/dashboard/:path*', '/scanner/:path*', '/api/events/:path*', '/api/controllers/:path*', '/admin/:path*', '/api/admin/:path*'],
}
