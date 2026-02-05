import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { 
  requestPriceChange, 
  approvePriceChange, 
  rejectPriceChange,
  getPendingPriceChanges 
} from '@/core/services/pricingService'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'

export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!['ADMIN', 'MANAGER'].includes(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const pending = await getPendingPriceChanges(user.orgId)
    return NextResponse.json({ changes: pending })
  } catch (error) {
    console.error('Get pending changes error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.PRICING_INTELLIGENCE)
  if (!enabled) {
    return NextResponse.json({ error: 'Pricing intelligence not enabled' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { itemId, newPrice, reason } = body

    if (!itemId || newPrice === undefined) {
      return NextResponse.json({ error: 'itemId and newPrice are required' }, { status: 400 })
    }

    const result = await requestPriceChange(itemId, newPrice, user.id, reason)
    return NextResponse.json(result)
  } catch (error) {
    console.error('Request price change error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!['ADMIN', 'MANAGER'].includes(user.role)) {
    return NextResponse.json({ error: 'Only managers can approve price changes' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { changeId, action } = body

    if (!changeId || !action) {
      return NextResponse.json({ error: 'changeId and action are required' }, { status: 400 })
    }

    if (action === 'approve') {
      await approvePriceChange(changeId, user.id)
    } else if (action === 'reject') {
      await rejectPriceChange(changeId, user.id)
    } else {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Approve/reject price change error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
