'use server'

import { prisma } from '@/lib/db'
import { ItemStatus } from '@prisma/client'
import { revalidatePath } from 'next/cache'
import { getCurrentUser } from '@/lib/auth'

export async function processReturn(formData: FormData): Promise<{ success: boolean; error?: string }> {
  const user = await getCurrentUser()
  if (!user) {
    return { success: false, error: 'Unauthorized' }
  }

  const itemId = formData.get('itemId') as string
  const returnReason = formData.get('returnReason') as string
  const returnOutcome = formData.get('returnOutcome') as string
  const locationId = formData.get('locationId') as string
  const notes = formData.get('notes') as string || null

  if (!itemId || !returnReason || !returnOutcome || !locationId) {
    return { success: false, error: 'Item, reason, outcome, and location are required' }
  }

  const item = await prisma.item.findUnique({
    where: { id: itemId },
    include: { location: true },
  })

  if (!item) {
    return { success: false, error: 'Item not found' }
  }

  if (item.status !== ItemStatus.SOLD) {
    return { success: false, error: 'Only sold items can be returned' }
  }

  let newStatus: ItemStatus
  switch (returnOutcome) {
    case 'RESTOCKED':
      newStatus = ItemStatus.IN_STOCK
      break
    case 'DAMAGED':
      newStatus = ItemStatus.DAMAGED
      break
    case 'REFURBISH':
      newStatus = ItemStatus.IN_STOCK
      break
    default:
      newStatus = ItemStatus.RETURNED
  }

  await prisma.$transaction(async (tx) => {
    await tx.item.update({
      where: { id: itemId },
      data: {
        status: newStatus,
        locationId,
        subStatus: returnOutcome === 'REFURBISH' ? 'BACKROOM' : null,
      },
    })

    await tx.inventoryEvent.create({
      data: {
        type: 'RETURNED',
        itemId,
        locationId,
        source: 'dashboard-return',
        metadata: {
          returnReason,
          returnOutcome,
          notes,
          previousStatus: item.status,
          previousLocationId: item.locationId,
          processedBy: user.id,
          processedByEmail: user.email,
        },
      },
    })
  })

  revalidatePath('/dashboard/returns')
  revalidatePath('/dashboard/items')
  revalidatePath('/dashboard')

  return { success: true }
}
