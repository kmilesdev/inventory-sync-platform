import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { createChannel, toggleChannel, getOrgChannels } from '@/core/services/channelService'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'
import { ChannelType } from '@prisma/client'

export async function GET() {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.MARKETPLACE_SYNDICATION)
  if (!enabled) {
    return NextResponse.json({ error: 'Marketplace syndication not enabled' }, { status: 403 })
  }

  try {
    const channels = await getOrgChannels(user.orgId)
    return NextResponse.json({ channels })
  } catch (error) {
    console.error('Get channels error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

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
    const body = await request.json()
    const { type, name, config } = body

    if (!type || !name) {
      return NextResponse.json({ error: 'Type and name are required' }, { status: 400 })
    }

    const validTypes: ChannelType[] = ['SHOPIFY', 'EBAY', 'STOCKX', 'GOAT', 'MANUAL']
    if (!validTypes.includes(type)) {
      return NextResponse.json({ error: 'Invalid channel type' }, { status: 400 })
    }

    const channel = await createChannel(user.orgId, name, type, config)
    return NextResponse.json({ channel })
  } catch (error) {
    console.error('Create channel error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!['ADMIN', 'MANAGER'].includes(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { channelId, enabled } = body

    if (!channelId || enabled === undefined) {
      return NextResponse.json({ error: 'channelId and enabled are required' }, { status: 400 })
    }

    await toggleChannel(channelId, enabled)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Toggle channel error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
