'use server'

import { prisma } from '@/lib/db'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getCurrentUser, canManageLocations } from '@/lib/auth'

export async function createLocation(formData: FormData) {
  const user = await getCurrentUser()
  if (!user || !canManageLocations(user)) {
    throw new Error('Unauthorized: Only managers and admins can create locations')
  }

  const name = formData.get('name') as string
  const externalSystem = formData.get('externalSystem') as string || null
  const externalId = formData.get('externalId') as string || null

  if (!name) {
    throw new Error('Name is required')
  }

  await prisma.location.create({
    data: { name, externalSystem, externalId },
  })

  revalidatePath('/dashboard/locations')
  redirect('/dashboard/locations')
}

export async function updateLocation(id: string, formData: FormData) {
  const user = await getCurrentUser()
  if (!user || !canManageLocations(user)) {
    throw new Error('Unauthorized: Only managers and admins can update locations')
  }

  const name = formData.get('name') as string
  const externalSystem = formData.get('externalSystem') as string || null
  const externalId = formData.get('externalId') as string || null

  if (!name) {
    throw new Error('Name is required')
  }

  await prisma.location.update({
    where: { id },
    data: { name, externalSystem, externalId },
  })

  revalidatePath('/dashboard/locations')
  redirect('/dashboard/locations')
}
