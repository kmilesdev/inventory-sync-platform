import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { createListing, getItemListings } from '@/core/services/channelService'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'

export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const itemId = request.nextUrl.searchParams.get('itemId')
  if (!itemId) {
    return NextResponse.json({ error: 'itemId is required' }, { status: 400 })
  }

  try {
    const listings = await getItemListings(itemId)
    return NextResponse.json({ listings })
  } catch (error) {
    console.error('Get listings error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.MARKETPLACE_SYNDICATION)
  if (!enabled) {
    return NextResponse.json({ error: 'Marketplace syndication not enabled' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { itemId, channelId, price } = body

    if (!itemId || !channelId) {
      return NextResponse.json({ error: 'itemId and channelId are required' }, { status: 400 })
    }

    const listing = await createListing(itemId, channelId, price)
    return NextResponse.json({ listing })
  } catch (error) {
    console.error('Create listing error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
