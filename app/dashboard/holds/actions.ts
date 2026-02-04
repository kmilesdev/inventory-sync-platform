'use server'

import { holdService } from '@/core/services/holdService'
import { revalidatePath } from 'next/cache'
import { getCurrentUser, canReleaseHolds } from '@/lib/auth'

export async function releaseHold(itemId: string) {
  const user = await getCurrentUser()
  if (!user || !canReleaseHolds(user)) {
    throw new Error('Unauthorized: Only managers and admins can release holds')
  }

  await holdService.releaseHold(itemId, 'dashboard')

  revalidatePath('/dashboard/holds')
  revalidatePath('/dashboard/items')
}
