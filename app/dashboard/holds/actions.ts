'use server'

import { holdService } from '@/core/services/holdService'
import { revalidatePath } from 'next/cache'
import { getCurrentUser, canReleaseHolds } from '@/lib/auth'
import { HoldChannel } from '@prisma/client'

export async function releaseHold(itemId: string) {
  const user = await getCurrentUser()
  if (!user || !canReleaseHolds(user)) {
    throw new Error('Unauthorized: Only managers and admins can release holds')
  }

  await holdService.releaseHold(itemId, 'dashboard')

  revalidatePath('/dashboard/holds')
  revalidatePath('/dashboard/items')
}

export async function overrideHold(itemId: string, reason: string) {
  const user = await getCurrentUser()
  if (!user || !canReleaseHolds(user)) {
    throw new Error('Unauthorized: Only managers and admins can override holds')
  }

  await holdService.overrideHold(
    itemId,
    {
      reason,
      overriddenBy: user.id,
      overrideType: 'MANAGER_OVERRIDE',
    },
    'dashboard-override'
  )

  revalidatePath('/dashboard/holds')
  revalidatePath('/dashboard/items')
}

export async function createHold(
  itemId: string,
  reason: string,
  channel: HoldChannel,
  ttlMinutes: number = 15
) {
  const user = await getCurrentUser()
  if (!user) {
    throw new Error('Unauthorized')
  }

  await holdService.reserveItem(itemId, ttlMinutes, reason, {
    channel,
    source: 'dashboard',
    userId: user.id,
  })

  revalidatePath('/dashboard/holds')
  revalidatePath('/dashboard/items')
}
