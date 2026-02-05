import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { requestDataExport, getDataExportFile } from '@/core/services/securityService'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'

export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Only administrators can download exports' }, { status: 403 })
  }

  const id = request.nextUrl.searchParams.get('id')
  if (!id) {
    return NextResponse.json({ error: 'Export ID is required' }, { status: 400 })
  }

  try {
    const result = await getDataExportFile(id, user.orgId)
    if (!result) {
      return NextResponse.json({ error: 'Export not found' }, { status: 404 })
    }

    return new NextResponse(result.content, {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${result.filename}"`,
      },
    })
  } catch (error) {
    console.error('Download export error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Only administrators can request exports' }, { status: 403 })
  }

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.ADVANCED_SECURITY)
  if (!enabled) {
    return NextResponse.json({ error: 'Advanced security not enabled' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { type } = body

    if (!['full', 'items', 'events', 'users'].includes(type)) {
      return NextResponse.json({ error: 'Invalid export type' }, { status: 400 })
    }

    const export_ = await requestDataExport(user.orgId, user.id, type)
    return NextResponse.json({ export: export_ })
  } catch (error) {
    console.error('Request export error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
