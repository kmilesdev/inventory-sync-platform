import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const code = request.nextUrl.searchParams.get('code')
  if (!code) {
    return NextResponse.json({ error: 'Code is required' }, { status: 400 })
  }

  try {
    let item = await prisma.item.findFirst({
      where: {
        location: { orgId: user.orgId },
        OR: [
          { id: code },
          { sku: code },
          { externalProductId: code },
          { externalVariantId: code },
        ],
      },
      include: {
        location: { select: { name: true } },
      },
    })

    if (!item) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 })
    }

    return NextResponse.json({
      item: {
        id: item.id,
        sku: item.sku,
        title: item.title,
        status: item.status,
        price: item.price.toString(),
        location: item.location,
      },
    })
  } catch (error) {
    console.error('Scan lookup error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
