import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { reconcileService } from '@/core/services/reconcileService'
import { prisma } from '@/lib/db'

export async function POST(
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

  const body = await request.json()
  const { driftItemId, action } = body

  if (!driftItemId || !['APPROVE', 'REJECT'].includes(action)) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  try {
    const report = await reconcileService.getDriftReport(params.reportId)
    
    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 })
    }

    if (report.orgId !== session.orgId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const driftItem = report.items.find(i => i.id === driftItemId)
    if (!driftItem) {
      return NextResponse.json({ error: 'Drift item not found in this report' }, { status: 404 })
    }

    const result = await reconcileService.approveDriftFix(driftItemId, session.userId, action)

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      eventId: result.eventId,
    })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to apply fix' },
      { status: 500 }
    )
  }
}
