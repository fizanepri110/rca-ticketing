import type { EventStatus } from '@prisma/client'

export const EVENT_STATUS: Record<EventStatus, { label: string; bg: string; color: string }> = {
  DRAFT:     { label: 'Brouillon', bg: '#f3f4f6', color: '#374151' },
  PUBLISHED: { label: 'En vente',  bg: '#d1fae5', color: '#065f46' },
  CANCELLED: { label: 'Annulé',    bg: '#fee2e2', color: '#991b1b' },
  COMPLETED: { label: 'Terminé',   bg: '#e0e7ff', color: '#3730a3' },
}
