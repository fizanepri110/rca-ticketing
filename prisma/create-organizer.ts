/**
 * Crée un compte ORGANISATEUR (ou promeut un compte existant).
 * L'inscription publique ne crée que des comptes clients : c'est le seul
 * moyen de créer un organisateur.
 *
 * Usage :
 *   npm run organizer:create -- "+23672000001" "Nom de l'organisateur" "motdepasse"
 */
import { PrismaClient, UserRole } from '@prisma/client'
import bcrypt from 'bcryptjs'

async function main() {
  const [phone, name, password] = process.argv.slice(2)
  if (!phone || !name || !password || password.length < 8) {
    console.error('Usage : npm run organizer:create -- "<téléphone>" "<nom>" "<mot de passe ≥ 8 caractères>"')
    process.exit(1)
  }
  const prisma = new PrismaClient()
  const passwordHash = await bcrypt.hash(password, 10)
  const user = await prisma.user.upsert({
    where: { phone },
    update: { name, role: UserRole.ORGANIZER, passwordHash },
    create: { phone, name, role: UserRole.ORGANIZER, passwordHash },
  })
  console.log(`✅ Organisateur prêt : ${user.name} (${user.phone})`)
  await prisma.$disconnect()
}

main().catch((e) => { console.error(e); process.exit(1) })
