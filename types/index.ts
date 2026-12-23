// ─── Enums (miroir de Prisma) ────────────────────────────────────────────────

export type UserRole = 'CLIENT' | 'ORGANIZER' | 'CONTROLLER' | 'ADMIN'
export type TicketStatus = 'PENDING_PAYMENT' | 'PAID' | 'CANCELLED' | 'USED'
export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED'
export type PaymentMethod = 'ORANGE_MONEY' | 'MOOV_MONEY' | 'MTN_MONEY' | 'CINETPAY'
export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'COMPLETED'

// ─── Entités ─────────────────────────────────────────────────────────────────

export interface User {
  id: string
  email: string | null
  phone: string
  name: string
  role: UserRole
  createdAt: Date
}

export interface Event {
  id: string
  title: string
  description: string
  date: Date
  endDate: Date | null
  location: string
  imageUrl: string | null
  status: EventStatus
  organizerId: string
  organizer?: User
  categories?: TicketCategory[]
  createdAt: Date
}

export interface TicketCategory {
  id: string
  eventId: string
  name: string
  description: string | null
  price: number          // En Francs CFA (XAF)
  totalSeats: number
  availableSeats: number
  color: string | null   // Couleur badge (ex: #FFD700 pour VIP)
}

export interface Ticket {
  id: string
  clientId: string
  eventId: string
  categoryId: string
  qrCode: string         // UUID v4 unique
  signature: string      // HMAC-SHA256(qrCode + ticketId + eventId)
  status: TicketStatus
  scannedAt: Date | null
  scannedBy: string | null
  createdAt: Date
  client?: User
  event?: Event
  category?: TicketCategory
  payment?: Payment
}

export interface Payment {
  id: string
  ticketId: string
  transactionId: string  // ID retourné par l'opérateur mobile
  amount: number
  method: PaymentMethod
  status: PaymentStatus
  operatorRef: string | null
  createdAt: Date
  updatedAt: Date
}

export interface Controller {
  id: string
  userId: string
  organizerId: string
  phone: string
  user?: User
  organizer?: User
}

// ─── DTOs / Formulaires ───────────────────────────────────────────────────────

export interface CreateEventDTO {
  title: string
  description: string
  date: string
  endDate?: string
  location: string
  imageUrl?: string
  categories: CreateCategoryDTO[]
}

export interface CreateCategoryDTO {
  name: string
  description?: string
  price: number
  totalSeats: number
  color?: string
}

export interface InitPaymentDTO {
  ticketCategoryId: string
  eventId: string
  method: PaymentMethod
  customerPhone: string
}

export interface ScanResultDTO {
  valid: boolean
  message: string
  ticket?: Pick<Ticket, 'id' | 'status' | 'scannedAt'>
  event?: Pick<Event, 'title' | 'date' | 'location'>
  category?: Pick<TicketCategory, 'name' | 'color'>
  holder?: Pick<User, 'name' | 'phone'>
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export interface JWTPayload {
  sub: string        // userId
  role: UserRole
  phone: string
  name: string
  iat?: number
  exp?: number
}

export interface AuthResponse {
  token: string
  user: Pick<User, 'id' | 'name' | 'phone' | 'role'>
}

// ─── API Response ─────────────────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  data?: T
  error?: string
  message?: string
}
