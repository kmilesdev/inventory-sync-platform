import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { runChannelReconciliation } from '@/core/services/channelService'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'

export async function POST(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!['ADMIN', 'MANAGER'].includes(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.MARKETPLACE_SYNDICATION)
  if (!enabled) {
    return NextResponse.json({ error: 'Marketplace syndication not enabled' }, { status: 403 })
  }

  try {
    const result = await runChannelReconciliation(user.orgId)
    return NextResponse.json({
      success: true,
      message: `Reconciliation complete. Fixed ${result.fixed} listings.`,
      ...result,
    })
  } catch (error) {
    console.error('Channel sync error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
