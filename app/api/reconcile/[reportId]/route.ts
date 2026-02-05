import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { reconcileService } from '@/core/services/reconcileService'
import { prisma } from '@/lib/db'

export async function GET(
  request: NextRequest,
  { params }: { params: { reportId: string } }
) {
  const session = await getSession()
  
  if (!session?.userId || !session?.orgId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const report = await reconcileService.getDriftReport(params.reportId)
    
    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 })
    }

    if (report.orgId !== session.orgId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    return NextResponse.json({ report })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch report' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { reportId: string } }
) {
  const session = await getSession()
  
  if (!session?.userId || !session?.orgId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = await prisma.user.findUnique({ where: { id: session.userId } })
  if (!user || !['ADMIN', 'MANAGER'].includes(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const report = await reconcileService.getDriftReport(params.reportId)
    
    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 })
    }

    if (report.orgId !== session.orgId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    await reconcileService.ignoreReport(params.reportId, session.userId)

    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to ignore report' },
      { status: 500 }
    )
  }
}
