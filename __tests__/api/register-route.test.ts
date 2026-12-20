/**
 * POST /api/auth/register — impossible de s'inscrire comme organisateur ou contrôleur.
 */
import { NextRequest } from 'next/server'

const mockCreate = jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'clxuser', ...data }))
jest.mock('@/lib/prisma', () => ({
  prisma: { user: { findUnique: jest.fn(async () => null), create: (a: { data: Record<string, unknown> }) => mockCreate(a) } },
}))

import { POST } from '@/app/api/auth/register/route'

it('crée toujours un compte CLIENT, même si un autre rôle est demandé', async () => {
  const res = await POST(new NextRequest('http://localhost/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ phone: '+23675000009', name: 'Pirate', password: 'motdepasse1', role: 'ORGANIZER', email: '' }),
  }))
  expect(res.status).toBe(201)
  expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ role: 'CLIENT', email: undefined }) }))
})
