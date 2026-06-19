import { PrismaClient, UserRole, EventStatus } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Démarrage du seed...')

  // ── Organizer ──────────────────────────────────────────────────────────────
  const organizer = await prisma.user.upsert({
    where: { phone: '+23672000001' },
    update: {},
    create: {
      phone: '+23672000001',
      email: 'organisateur@billetrca.com',
      name: 'Jean-Baptiste Kolingba',
      passwordHash: await bcrypt.hash('password123', 10),
      role: UserRole.ORGANIZER,
    },
  })
  console.log('✅ Organisateur créé :', organizer.name)

  // ── Client ────────────────────────────────────────────────────────────────
  const client = await prisma.user.upsert({
    where: { phone: '+23675000002' },
    update: {},
    create: {
      phone: '+23675000002',
      email: 'client@billetrca.com',
      name: 'Marie Ndoumba',
      passwordHash: await bcrypt.hash('password123', 10),
      role: UserRole.CLIENT,
    },
  })
  console.log('✅ Client créé :', client.name)

  // ── Contrôleur ────────────────────────────────────────────────────────────
  const controllerUser = await prisma.user.upsert({
    where: { phone: '+23677000003' },
    update: {},
    create: {
      phone: '+23677000003',
      name: 'Paul Samba',
      passwordHash: await bcrypt.hash('password123', 10),
      role: UserRole.CONTROLLER,
    },
  })

  await prisma.controller.upsert({
    where: { userId_organizerId: { userId: controllerUser.id, organizerId: organizer.id } },
    update: {},
    create: {
      userId: controllerUser.id,
      organizerId: organizer.id,
      phone: controllerUser.phone,
    },
  })
  console.log('✅ Contrôleur créé :', controllerUser.name)

  // ── Événement ─────────────────────────────────────────────────────────────
  const event = await prisma.event.create({
    data: {
      title: 'Gala de Bangui 2025',
      description: 'La soirée événementielle la plus attendue de la République Centrafricaine. Musique live, gastronomie et networking.',
      date: new Date('2025-12-31T20:00:00Z'),
      endDate: new Date('2026-01-01T02:00:00Z'),
      location: 'Palais des Congrès, Bangui',
      imageUrl: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800',
      status: EventStatus.PUBLISHED,
      organizerId: organizer.id,
      categories: {
        create: [
          {
            name: 'Standard',
            description: 'Accès général à la salle',
            price: 5000,
            totalSeats: 500,
            availableSeats: 500,
            color: '#6B7280',
            sortOrder: 1,
          },
          {
            name: 'VIP',
            description: 'Accès zone VIP avec boissons incluses',
            price: 15000,
            totalSeats: 100,
            availableSeats: 100,
            color: '#F59E0B',
            sortOrder: 2,
          },
          {
            name: 'VVIP',
            description: 'Accès loge privée, menu gastronomique complet',
            price: 50000,
            totalSeats: 20,
            availableSeats: 20,
            color: '#8B5CF6',
            sortOrder: 3,
          },
        ],
      },
    },
  })
  console.log('✅ Événement créé :', event.title)
  console.log('\n🎉 Seed terminé avec succès !')
  console.log('\nComptes de test :')
  console.log('  📱 Organisateur : +23672000001 / password123')
  console.log('  📱 Client       : +23675000002 / password123')
  console.log('  📱 Contrôleur   : +23677000003 / password123')
}

main()
  .catch((e) => {
    console.error('❌ Erreur seed :', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
