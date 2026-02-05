import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { authenticateApiRequest, requirePermission } from '@/lib/apiAuth'

export async function GET(request: NextRequest) {
  const auth = await authenticateApiRequest(request)
  const permError = requirePermission(auth, 'items:read')
  if (permError) return permError

  const searchParams = request.nextUrl.searchParams
  const locationId = searchParams.get('locationId')
  const status = searchParams.get('status')
  const category = searchParams.get('category')
  const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100)
  const offset = parseInt(searchParams.get('offset') || '0')

  try {
    const where: Record<string, unknown> = {
      location: { orgId: auth.orgId },
    }
    
    if (locationId) where.locationId = locationId
    if (status) where.status = status
    if (category) where.category = category

    const [items, total] = await Promise.all([
      prisma.item.findMany({
        where,
        include: { location: { select: { id: true, name: true } } },
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.item.count({ where }),
    ])

    return NextResponse.json({
      items: items.map(item => ({
        id: item.id,
        sku: item.sku,
        title: item.title,
        category: item.category,
        size: item.size,
        condition: item.condition,
        conditionGrade: item.conditionGrade,
        price: Number(item.price),
        cost: item.cost ? Number(item.cost) : null,
        status: item.status,
        subStatus: item.subStatus,
        location: item.location,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      })),
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + items.length < total,
      },
    })
  } catch (error) {
    console.error('API v1 items error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
