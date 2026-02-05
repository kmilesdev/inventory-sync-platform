import { prisma } from '@/lib/db'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'
import archiver from 'archiver'
import { createWriteStream, createReadStream } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'

export interface SSOConfig {
  provider: 'oidc' | 'saml'
  issuer?: string
  clientId?: string
  clientSecret?: string
  authorizationUrl?: string
  tokenUrl?: string
  metadataUrl?: string
  certificate?: string
}

export async function getOrgSettings(orgId: string) {
  let settings = await prisma.orgSettings.findUnique({
    where: { orgId },
  })

  if (!settings) {
    settings = await prisma.orgSettings.create({
      data: { orgId },
    })
  }

  return settings
}

export async function updateSSOConfig(
  orgId: string,
  enabled: boolean,
  provider?: string,
  config?: SSOConfig
) {
  return prisma.orgSettings.upsert({
    where: { orgId },
    create: {
      orgId,
      ssoEnabled: enabled,
      ssoProvider: provider,
      ssoConfig: config,
    },
    update: {
      ssoEnabled: enabled,
      ssoProvider: provider,
      ssoConfig: config,
    },
  })
}

export async function getIPAllowlist(orgId: string): Promise<string[]> {
  const settings = await getOrgSettings(orgId)
  return settings.ipAllowlist
}

export async function updateIPAllowlist(orgId: string, ips: string[]) {
  const validIps = ips.filter(ip => {
    const ipv4Pattern = /^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/
    const ipv6Pattern = /^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}(\/\d{1,3})?$/
    return ipv4Pattern.test(ip) || ipv6Pattern.test(ip)
  })

  return prisma.orgSettings.upsert({
    where: { orgId },
    create: { orgId, ipAllowlist: validIps },
    update: { ipAllowlist: validIps },
  })
}

function ipToLong(ip: string): number {
  const parts = ip.split('.').map(Number)
  return ((parts[0] << 24) + (parts[1] << 16) + (parts[2] << 8) + parts[3]) >>> 0
}

function isIPInCIDR(ip: string, cidr: string): boolean {
  const [range, bits] = cidr.split('/')
  const mask = bits ? parseInt(bits) : 32
  
  if (mask < 0 || mask > 32) return false
  
  const ipLong = ipToLong(ip)
  const rangeLong = ipToLong(range)
  const maskBits = mask === 0 ? 0 : (~0 << (32 - mask)) >>> 0
  
  return (ipLong & maskBits) === (rangeLong & maskBits)
}

export function checkIPAllowed(clientIP: string, allowlist: string[]): boolean {
  if (allowlist.length === 0) return true
  
  const ipv4Pattern = /^(\d{1,3}\.){3}\d{1,3}$/
  if (!ipv4Pattern.test(clientIP)) {
    return true
  }
  
  for (const allowed of allowlist) {
    if (allowed.includes('/')) {
      if (isIPInCIDR(clientIP, allowed)) return true
    } else {
      if (allowed === clientIP) return true
    }
  }
  
  return false
}

const BASE_PERMISSIONS = [
  'items:read', 'items:write', 'items:delete',
  'locations:read', 'locations:write', 'locations:delete',
  'transfers:read', 'transfers:write',
  'holds:read', 'holds:write',
  'reports:read',
  'settings:read', 'settings:write',
  'users:read', 'users:write',
  'audit:read',
]

const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
  ADMIN: BASE_PERMISSIONS,
  MANAGER: ['items:read', 'items:write', 'locations:read', 'transfers:read', 'transfers:write', 'holds:read', 'holds:write', 'reports:read'],
  INTAKE: ['items:read', 'items:write', 'locations:read'],
  CASHIER: ['items:read', 'holds:read', 'holds:write'],
  AUDITOR: ['items:read', 'locations:read', 'transfers:read', 'holds:read', 'reports:read', 'audit:read'],
  STAFF: ['items:read', 'locations:read'],
}

export async function getRolePermissions(orgId: string, role: string): Promise<string[]> {
  const customPerms = await prisma.customRolePermission.findMany({
    where: { orgId, role },
  })

  if (customPerms.length === 0) {
    return ROLE_DEFAULT_PERMISSIONS[role] || []
  }

  const permissions = new Set<string>()
  
  for (const perm of customPerms) {
    if (perm.granted) {
      permissions.add(perm.permission)
    }
  }

  return Array.from(permissions)
}

export async function updateRolePermissions(
  orgId: string,
  role: string,
  permissions: { permission: string; granted: boolean }[]
) {
  const operations = permissions.map(p =>
    prisma.customRolePermission.upsert({
      where: { orgId_role_permission: { orgId, role, permission: p.permission } },
      create: { orgId, role, permission: p.permission, granted: p.granted },
      update: { granted: p.granted },
    })
  )

  await prisma.$transaction(operations)
  return { success: true }
}

export async function getCustomPermissions(orgId: string) {
  const perms = await prisma.customRolePermission.findMany({
    where: { orgId },
    orderBy: [{ role: 'asc' }, { permission: 'asc' }],
  })

  const byRole: Record<string, Record<string, boolean>> = {}
  
  for (const perm of perms) {
    if (!byRole[perm.role]) byRole[perm.role] = {}
    byRole[perm.role][perm.permission] = perm.granted
  }

  return {
    byRole,
    allPermissions: BASE_PERMISSIONS,
    allRoles: Object.keys(ROLE_DEFAULT_PERMISSIONS),
  }
}

export async function requestDataExport(
  orgId: string,
  requestedBy: string,
  type: 'full' | 'items' | 'events' | 'users'
) {
  const export_ = await prisma.dataExport.create({
    data: {
      orgId,
      requestedBy,
      type,
      status: 'PENDING',
    },
  })

  processDataExport(export_.id).catch(console.error)

  return export_
}

async function processDataExport(exportId: string) {
  const export_ = await prisma.dataExport.findUnique({
    where: { id: exportId },
    include: { org: true },
  })

  if (!export_) return

  await prisma.dataExport.update({
    where: { id: exportId },
    data: { status: 'PROCESSING' },
  })

  try {
    const filePath = join(tmpdir(), `export-${exportId}.json`)

    let data: Record<string, unknown> = {}

    if (export_.type === 'full' || export_.type === 'items') {
      data.items = await prisma.item.findMany({
        where: { location: { orgId: export_.orgId } },
        include: { location: { select: { name: true } } },
      })
    }

    if (export_.type === 'full' || export_.type === 'events') {
      data.events = await prisma.inventoryEvent.findMany({
        where: { item: { location: { orgId: export_.orgId } } },
        orderBy: { createdAt: 'desc' },
        take: 50000,
      })
    }

    if (export_.type === 'full' || export_.type === 'users') {
      data.users = await prisma.user.findMany({
        where: { orgId: export_.orgId },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
        },
      })
    }

    data.locations = await prisma.location.findMany({
      where: { orgId: export_.orgId },
    })

    data.exportedAt = new Date().toISOString()
    data.orgSlug = export_.org.slug

    const jsonContent = JSON.stringify(data, null, 2)
    const { writeFile } = await import('fs/promises')
    await writeFile(filePath, jsonContent)

    await prisma.dataExport.update({
      where: { id: exportId },
      data: {
        status: 'COMPLETED',
        filePath,
        fileSize: Buffer.byteLength(jsonContent),
        completedAt: new Date(),
      },
    })
  } catch (error) {
    console.error('Data export error:', error)
    await prisma.dataExport.update({
      where: { id: exportId },
      data: { status: 'FAILED' },
    })
  }
}

export async function getDataExports(orgId: string) {
  return prisma.dataExport.findMany({
    where: { orgId },
    orderBy: { createdAt: 'desc' },
    take: 20,
  })
}

export async function getDataExportFile(exportId: string, orgId: string) {
  const export_ = await prisma.dataExport.findFirst({
    where: { id: exportId, orgId, status: 'COMPLETED' },
  })

  if (!export_ || !export_.filePath) {
    return null
  }

  try {
    const { readFile } = await import('fs/promises')
    const content = await readFile(export_.filePath, 'utf-8')
    return { content, filename: `export-${export_.orgId}-${export_.type}.json` }
  } catch {
    return null
  }
}
