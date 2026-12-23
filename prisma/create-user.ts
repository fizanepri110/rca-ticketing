/**
 * Crée (ou met à jour) un compte avec un rôle donné.
 * L'inscription publique ne crée que des clients : c'est le moyen de créer
 * les comptes de l'équipe BilletRCA (ADMIN) ou un organisateur directement.
 *
 * Usage :
 *   npm run user:create -- ADMIN "+23672000001" "Nom" "motdepasse"
 *   npm run organizer:create -- "+23672000001" "Nom" "motdepasse"
 */
import { normalizePhone } from '../lib/phone'
import { PrismaClient, UserRole } from '@prisma/client'
import bcrypt from 'bcryptjs'

async function main() {
  const args = process.argv.slice(2)
  const role = (args.length === 4 ? args.shift() : 'ORGANIZER')!.toUpperCase() as UserRole
  const [rawPhone, name, password] = args
  const phone = rawPhone ? normalizePhone(rawPhone) : rawPhone
  if (!Object.values(UserRole).includes(role) || !phone || !name || !password || password.length < 8) {
    console.error('Usage : npm run user:create -- <ADMIN|ORGANIZER|CONTROLLER|CLIENT> "<téléphone>" "<nom>" "<mot de passe ≥ 8 caractères>"')
    process.exit(1)
  }
  const prisma = new PrismaClient()
  const passwordHash = await bcrypt.hash(password, 10)
  const user = await prisma.user.upsert({
    where: { phone },
    update: { name, role, passwordHash },
    create: { phone, name, role, passwordHash },
  })
  console.log(`✅ Compte ${role} prêt : ${user.name} (${user.phone})`)
  await prisma.$disconnect()
}

main().catch((e) => { console.error(e); process.exit(1) })
