import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { generatePricingSuggestion, savePricingSuggestion } from '@/core/services/pricingService'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'

export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.PRICING_INTELLIGENCE)
  if (!enabled) {
    return NextResponse.json({ error: 'Pricing intelligence not enabled for this organization' }, { status: 403 })
  }

  const itemId = request.nextUrl.searchParams.get('itemId')
  if (!itemId) {
    return NextResponse.json({ error: 'itemId is required' }, { status: 400 })
  }

  try {
    const suggestion = await generatePricingSuggestion(user.orgId, itemId)
    if (!suggestion) {
      return NextResponse.json({ error: 'Unable to generate suggestion' }, { status: 404 })
    }

    return NextResponse.json(suggestion)
  } catch (error) {
    console.error('Pricing suggestion error:', error)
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
    const { itemId } = body

    if (!itemId) {
      return NextResponse.json({ error: 'itemId is required' }, { status: 400 })
    }

    const suggestion = await generatePricingSuggestion(user.orgId, itemId)
    if (!suggestion) {
      return NextResponse.json({ error: 'Unable to generate suggestion' }, { status: 404 })
    }

    const saved = await savePricingSuggestion(itemId, suggestion)
    return NextResponse.json({ ...suggestion, id: saved.id })
  } catch (error) {
    console.error('Save pricing suggestion error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
