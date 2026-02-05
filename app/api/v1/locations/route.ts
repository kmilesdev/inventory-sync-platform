import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { authenticateApiRequest, requirePermission } from '@/lib/apiAuth'

export async function GET(request: NextRequest) {
  const auth = await authenticateApiRequest(request)
  const permError = requirePermission(auth, 'locations:read')
  if (permError) return permError

  try {
    const locations = await prisma.location.findMany({
      where: { orgId: auth.orgId },
      select: {
        id: true,
        name: true,
        externalSystem: true,
        externalId: true,
        createdAt: true,
        _count: {
          select: { items: true },
        },
      },
      orderBy: { name: 'asc' },
    })

    return NextResponse.json({
      locations: locations.map(loc => ({
        id: loc.id,
        name: loc.name,
        externalSystem: loc.externalSystem,
        externalId: loc.externalId,
        itemCount: loc._count.items,
        createdAt: loc.createdAt.toISOString(),
      })),
    })
  } catch (error) {
    console.error('API v1 locations error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
