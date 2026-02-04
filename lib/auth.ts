import { cookies } from 'next/headers'
import { prisma } from '@/lib/db'
import { UserRole } from '@prisma/client'

export type SessionUser = {
  id: string
  email: string
  role: UserRole
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies()
  const userId = cookieStore.get('user_id')?.value

  if (!userId) {
    return null
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true },
  })

  return user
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

export function canCreateTransfers(user: SessionUser): boolean {
  return true
}

export function canReceiveTransfers(user: SessionUser): boolean {
  return true
}

export function canReleaseHolds(user: SessionUser): boolean {
  return user.role === 'ADMIN' || user.role === 'MANAGER'
}

export function canOverrideSell(user: SessionUser): boolean {
  return user.role === 'ADMIN' || user.role === 'MANAGER'
}
