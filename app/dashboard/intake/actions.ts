'use server'

import { prisma } from '@/lib/db'
import { PayoutType } from '@prisma/client'
import { revalidatePath } from 'next/cache'

export async function createIntakeItem(formData: FormData): Promise<{ success: boolean; itemId?: string; error?: string }> {
  const sku = formData.get('sku') as string
  const title = formData.get('title') as string
  const category = formData.get('category') as string || null
  const size = formData.get('size') as string || null
  const condition = formData.get('condition') as string || null
  const conditionGrade = formData.get('conditionGrade') as string || null
  const authenticationNotes = formData.get('authenticationNotes') as string || null
  const photosJson = formData.get('photos') as string
  const priceStr = formData.get('price') as string
  const costStr = formData.get('cost') as string
  const locationId = formData.get('locationId') as string
  const subStatusStr = formData.get('subStatus') as string || null
  const payoutTypeStr = formData.get('payoutType') as string || null
  const payoutMethod = formData.get('payoutMethod') as string || null
  const consignmentSplitStr = formData.get('consignmentSplit') as string || null
  const consignorName = formData.get('consignorName') as string || null
  const consignorContact = formData.get('consignorContact') as string || null

  if (!sku || !title || !priceStr || !locationId) {
    return { success: false, error: 'SKU, title, price, and location are required' }
  }

  const existingSku = await prisma.item.findUnique({ where: { sku } })
  if (existingSku) {
    return { success: false, error: 'SKU already exists' }
  }

  const price = parseFloat(priceStr)
  const cost = costStr ? parseFloat(costStr) : null
  const consignmentSplit = consignmentSplitStr ? parseFloat(consignmentSplitStr) : null

  let photos: string[] | null = null
  try {
    const parsed = JSON.parse(photosJson)
    if (Array.isArray(parsed) && parsed.length > 0) {
      photos = parsed
    }
  } catch {
    photos = null
  }

  const subStatus = subStatusStr === 'BACKROOM' || subStatusStr === 'FLOOR' ? subStatusStr : null
  const payoutType = payoutTypeStr && ['CONSIGNMENT', 'BUY_OUTRIGHT', 'TRADE_IN'].includes(payoutTypeStr) 
    ? payoutTypeStr as PayoutType 
    : null

  const item = await prisma.item.create({
    data: {
      sku,
      title,
      category,
      size,
      condition,
      conditionGrade,
      authenticationNotes,
      photos,
      price,
      cost,
      payoutType,
      payoutMethod,
      consignmentSplit,
      consignorName,
      consignorContact,
      status: 'IN_STOCK',
      subStatus,
      locationId,
    },
  })

  await prisma.inventoryEvent.create({
    data: {
      type: 'CREATED',
      itemId: item.id,
      locationId,
      source: 'intake',
      metadata: {
        conditionGrade,
        hasAuthNotes: !!authenticationNotes,
        photoCount: photos?.length || 0,
        subStatus,
        payoutType,
        payoutMethod,
        consignmentSplit,
        consignorName: consignorName ? '[recorded]' : null,
      },
    },
  })

  revalidatePath('/dashboard/items')
  revalidatePath('/dashboard')

  return { success: true, itemId: item.id }
}
