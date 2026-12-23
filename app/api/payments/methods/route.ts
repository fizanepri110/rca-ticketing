import { NextResponse } from 'next/server'
import { availableMethods } from '@/lib/payments/config'

export const dynamic = 'force-dynamic'

/** GET /api/payments/methods — moyens de paiement proposés aux clients. */
export async function GET() {
  return NextResponse.json({ methods: availableMethods() })
}
