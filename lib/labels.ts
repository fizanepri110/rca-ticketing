import type { EventStatus } from '@prisma/client'

export const EVENT_STATUS: Record<EventStatus, { label: string; bg: string; color: string }> = {
  DRAFT:     { label: 'Brouillon', bg: '#f3f4f6', color: '#374151' },
  PUBLISHED: { label: 'En vente',  bg: '#d1fae5', color: '#065f46' },
  CANCELLED: { label: 'Annulé',    bg: '#fee2e2', color: '#991b1b' },
  COMPLETED: { label: 'Terminé',   bg: '#e0e7ff', color: '#3730a3' },
}

export const CAGNOTTE_STATUS = {
  DRAFT: { label: 'Brouillon', bg: '#f3f4f6', color: '#374151' },
  ACTIVE: { label: 'En cours', bg: '#dcfce7', color: '#166534' },
  CLOSED: { label: 'Clôturée', bg: '#e0e7ff', color: '#3730a3' },
  SUSPENDED: { label: 'Suspendue', bg: '#fee2e2', color: '#991b1b' },
} as const

export const WITHDRAWAL_STATUS = {
  PENDING: { label: 'En attente', bg: '#fef3c7', color: '#92400e' },
  APPROVED: { label: 'Validé, à verser', bg: '#dbeafe', color: '#1e40af' },
  PAID: { label: 'Versé', bg: '#dcfce7', color: '#166534' },
  REJECTED: { label: 'Refusé', bg: '#fee2e2', color: '#991b1b' },
} as const
