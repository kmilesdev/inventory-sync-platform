import { prisma } from '@/lib/db'
import { UserRole } from '@prisma/client'
import { getSession, createSession, destroySession } from './session'
import bcrypt from 'bcryptjs'
import { logger } from './logger'

export type SessionUser = {
  id: string
  email: string
  role: UserRole
  orgId: string
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getSession()

  if (!session.isLoggedIn || !session.userId) {
    return null
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, role: true, orgId: true },
  })

  return user
}

export async function login(email: string, password: string): Promise<{ success: boolean; error?: string }> {
  const user = await prisma.user.findUnique({
    where: { email },
  })

  if (!user || !user.passwordHash) {
    logger.auth('login_failed', undefined, false)
    return { success: false, error: 'Invalid email or password' }
  }

  const isValid = await bcrypt.compare(password, user.passwordHash)

  if (!isValid) {
    logger.auth('login_failed', user.id, false)
    return { success: false, error: 'Invalid email or password' }
  }

  await createSession(user.id, user.email, user.role, user.orgId)
  logger.auth('login', user.id)
  
  return { success: true }
}

export async function logout(): Promise<void> {
  const session = await getSession()
  const userId = session.userId
  await destroySession()
  logger.auth('logout', userId)
}

export async function register(
  email: string,
  password: string,
  orgId: string,
  name?: string,
  role?: UserRole
): Promise<{ success: boolean; error?: string; userId?: string }> {
  const existing = await prisma.user.findUnique({
    where: { email },
  })

  if (existing) {
    return { success: false, error: 'Email already registered' }
  }

  const passwordHash = await bcrypt.hash(password, 10)

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name,
      role: role || 'STAFF',
      orgId,
    },
  })

  logger.auth('register', user.id)
  
  return { success: true, userId: user.id }
}

export async function requireAuth(): Promise<SessionUser> {
  const user = await getCurrentUser()
  if (!user) {
    throw new Error('Unauthorized')
  }
  return user
}

export async function requireRole(allowedRoles: UserRole[]): Promise<SessionUser> {
  const user = await requireAuth()
  if (!allowedRoles.includes(user.role)) {
    throw new Error('Forbidden')
  }
  return user
}

export function isAdmin(user: SessionUser): boolean {
  return user.role === 'ADMIN'
}

export function isManager(user: SessionUser): boolean {
  return user.role === 'ADMIN' || user.role === 'MANAGER'
}

export function canManageLocations(user: SessionUser): boolean {
  return user.role === 'ADMIN' || user.role === 'MANAGER'
}

export function canIntake(user: SessionUser): boolean {
  return ['ADMIN', 'MANAGER', 'INTAKE'].includes(user.role)
}

export function canSell(user: SessionUser): boolean {
  return ['ADMIN', 'MANAGER', 'CASHIER'].includes(user.role)
}

export function canAudit(user: SessionUser): boolean {
  return ['ADMIN', 'MANAGER', 'AUDITOR'].includes(user.role)
}

export function canCreateTransfers(user: SessionUser): boolean {
  return ['ADMIN', 'MANAGER', 'INTAKE', 'STAFF'].includes(user.role)
}

export function canReceiveTransfers(user: SessionUser): boolean {
  return ['ADMIN', 'MANAGER', 'INTAKE', 'STAFF'].includes(user.role)
}

export function canReleaseHolds(user: SessionUser): boolean {
  return user.role === 'ADMIN' || user.role === 'MANAGER'
}

export function canOverrideSell(user: SessionUser): boolean {
  return user.role === 'ADMIN' || user.role === 'MANAGER'
}

export function canViewReports(user: SessionUser): boolean {
  return ['ADMIN', 'MANAGER', 'AUDITOR'].includes(user.role)
}

export function canManageUsers(user: SessionUser): boolean {
  return user.role === 'ADMIN'
}
