import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { shopifyConnector } from '@/connectors/shopify'
import { reconcileService, DriftDetail } from '@/core/services/reconcileService'
import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'

export async function POST(request: NextRequest) {
  const session = await getSession()
  
  if (!session?.userId || !session?.orgId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = await prisma.user.findUnique({ where: { id: session.userId } })
  if (!user || !['ADMIN', 'MANAGER'].includes(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    if (!shopifyConnector.isConfigured()) {
      return NextResponse.json({ error: 'Shopify not configured' }, { status: 400 })
    }

    logger.info('Starting manual reconciliation', { userId: session.userId, orgId: session.orgId })

    const result = await shopifyConnector.reconcile()

    const details: DriftDetail[] = result.details.map(d => {
      if (d.issue?.includes('not found in Shopify')) {
        return {
          itemId: d.itemId,
          externalId: d.externalId,
          issueType: 'MISSING_EXTERNAL' as const,
          description: d.issue,
          suggestedFix: 'Mark item as sold or remove from inventory',
        }
      } else if (d.issue?.includes('not in local database')) {
        return {
          externalId: d.externalId,
          issueType: 'MISSING_LOCAL' as const,
          description: d.issue,
          suggestedFix: 'Import item from Shopify or ignore',
        }
      } else if (d.issue?.includes('Quantity mismatch')) {
        const match = d.issue.match(/local=(\d+), external=(\d+)/)
        const localQty = match ? parseInt(match[1]) : undefined
        const externalQty = match ? parseInt(match[2]) : undefined
        return {
          itemId: d.itemId,
          externalId: d.externalId,
          issueType: 'QUANTITY_MISMATCH' as const,
          description: d.issue,
          localStatus: localQty === 1 ? 'IN_STOCK' : 'SOLD',
          externalQty,
          suggestedFix: externalQty === 0 ? 'Mark item as sold' : 'Mark item as in stock',
        }
      }
      return {
        itemId: d.itemId,
        externalId: d.externalId,
        issueType: 'STATUS_MISMATCH' as const,
        description: d.issue || 'Unknown issue',
      }
    })

    const report = await reconcileService.createDriftReport(
      session.orgId,
      'shopify',
      {
        matched: result.matched,
        mismatched: result.mismatched,
        missingLocal: result.missingLocal,
        missingExternal: result.missingExternal,
      },
      details
    )

    logger.info('Reconciliation complete', { 
      reportId: report.id, 
      matched: result.matched,
      mismatched: result.mismatched,
    })

    return NextResponse.json({
      success: true,
      reportId: report.id,
      summary: {
        matched: result.matched,
        mismatched: result.mismatched,
        missingLocal: result.missingLocal,
        missingExternal: result.missingExternal,
      },
    })
  } catch (error) {
    logger.error('Reconciliation failed', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Reconciliation failed' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  const session = await getSession()
  
  if (!session?.userId || !session?.orgId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(request.url)
  const status = url.searchParams.get('status') as 'PENDING' | 'PARTIAL' | 'RESOLVED' | 'IGNORED' | null

  try {
    const reports = await reconcileService.getDriftReports(session.orgId, status || undefined)
    return NextResponse.json({ reports })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch reports' },
      { status: 500 }
    )
  }
}
