import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { authenticateApiRequest, requirePermission } from '@/lib/apiAuth'

export async function GET(request: NextRequest) {
  const auth = await authenticateApiRequest(request)
  const permError = requirePermission(auth, 'items:read')
  if (permError) return permError

  const searchParams = request.nextUrl.searchParams
  const locationId = searchParams.get('locationId')

  try {
    const where: Record<string, unknown> = {
      location: { orgId: auth.orgId },
    }
    
    if (locationId) where.locationId = locationId

    const statusCounts = await prisma.item.groupBy({
      by: ['status', 'locationId'],
      where,
      _count: { id: true },
    })

    const locations = await prisma.location.findMany({
      where: { orgId: auth.orgId },
      select: { id: true, name: true },
    })

    const locationMap = new Map(locations.map(l => [l.id, l.name]))

    const summary: Record<string, Record<string, number>> = {}
    
    for (const row of statusCounts) {
      const locName = locationMap.get(row.locationId) || 'Unknown'
      if (!summary[locName]) {
        summary[locName] = {}
      }
      summary[locName][row.status] = row._count.id
    }

    const totals: Record<string, number> = {}
    for (const row of statusCounts) {
      totals[row.status] = (totals[row.status] || 0) + row._count.id
    }

    return NextResponse.json({
      byLocation: summary,
      totals,
      generatedAt: new Date().toISOString(),
    })
  } catch (error) {
    console.error('API v1 inventory error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
