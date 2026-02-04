'use server'

import { inventoryService } from '@/core/services/inventoryService'
import { revalidatePath } from 'next/cache'
import { getCurrentUser, canCreateTransfers, canReceiveTransfers } from '@/lib/auth'

export async function createTransfer(formData: FormData) {
  const user = await getCurrentUser()
  if (!user || !canCreateTransfers(user)) {
    throw new Error('Unauthorized: You do not have permission to create transfers')
  }

  const itemId = formData.get('itemId') as string
  const toLocationId = formData.get('toLocationId') as string

  if (!itemId || !toLocationId) {
    throw new Error('Item and destination location are required')
  }

  await inventoryService.transferItem(itemId, toLocationId, 'dashboard')

  revalidatePath('/dashboard/transfers')
  revalidatePath('/dashboard/items')
}

export async function receiveTransfer(transferId: string) {
  const user = await getCurrentUser()
  if (!user || !canReceiveTransfers(user)) {
    throw new Error('Unauthorized: You do not have permission to receive transfers')
  }

  await inventoryService.receiveTransfer(transferId, 'dashboard')

  revalidatePath('/dashboard/transfers')
  revalidatePath('/dashboard/items')
}
