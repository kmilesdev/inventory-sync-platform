import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { getBulkRepricingSuggestions } from '@/core/services/pricingService'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'

export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.PRICING_INTELLIGENCE)
  if (!enabled) {
    return NextResponse.json({ error: 'Pricing intelligence not enabled' }, { status: 403 })
  }

  const locationId = request.nextUrl.searchParams.get('locationId') || undefined
  const category = request.nextUrl.searchParams.get('category') || undefined

  try {
    const suggestions = await getBulkRepricingSuggestions(user.orgId, { locationId, category })
    return NextResponse.json({ suggestions })
  } catch (error) {
    console.error('Bulk repricing error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
