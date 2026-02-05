import crypto from 'crypto'
import { prisma } from '@/lib/db'

export const API_PERMISSIONS = {
  'items:read': 'Read items and inventory',
  'items:write': 'Create and update items',
  'locations:read': 'Read locations',
  'locations:write': 'Create and update locations',
  'analytics:read': 'Read analytics data',
  'transfers:read': 'Read transfers',
  'holds:read': 'Read holds',
} as const

export type ApiPermission = keyof typeof API_PERMISSIONS

export function generateApiKey(): { key: string; prefix: string; hash: string } {
  const randomBytes = crypto.randomBytes(32)
  const key = `inv_${randomBytes.toString('base64url')}`
  const prefix = key.substring(0, 12)
  const hash = crypto.createHash('sha256').update(key).digest('hex')
  
  return { key, prefix, hash }
}

export function hashApiKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex')
}

export async function createApiKey(
  orgId: string,
  name: string,
  permissions: string[],
  expiresAt?: Date
) {
  const { key, prefix, hash } = generateApiKey()
  
  await prisma.apiKey.create({
    data: {
      name,
      keyHash: hash,
      keyPrefix: prefix,
      orgId,
      permissions,
      expiresAt,
    },
  })
  
  return { key, prefix }
}

export async function validateApiKey(key: string): Promise<{
  valid: boolean
  orgId?: string
  permissions?: string[]
  error?: string
}> {
  if (!key || !key.startsWith('inv_')) {
    return { valid: false, error: 'Invalid API key format' }
  }

  const hash = hashApiKey(key)
  
  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash: hash },
    include: { org: true },
  })

  if (!apiKey) {
    return { valid: false, error: 'API key not found' }
  }

  if (apiKey.revokedAt) {
    return { valid: false, error: 'API key has been revoked' }
  }

  if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
    return { valid: false, error: 'API key has expired' }
  }

  await prisma.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() },
  })

  return {
    valid: true,
    orgId: apiKey.orgId,
    permissions: apiKey.permissions,
  }
}

export async function getOrgApiKeys(orgId: string) {
  return prisma.apiKey.findMany({
    where: { orgId, revokedAt: null },
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      permissions: true,
      expiresAt: true,
      lastUsedAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
  })
}

export async function revokeApiKey(id: string, orgId: string) {
  return prisma.apiKey.updateMany({
    where: { id, orgId },
    data: { revokedAt: new Date() },
  })
}

export function hasPermission(
  permissions: string[],
  required: string | string[]
): boolean {
  const requiredPerms = Array.isArray(required) ? required : [required]
  return requiredPerms.every(p => permissions.includes(p))
}
