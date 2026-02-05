import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { setFeatureEnabled, getOrgFeatures, PREMIUM_FEATURES, PremiumFeature } from '@/lib/featureFlags'

export async function GET() {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const features = await getOrgFeatures(user.orgId)
    return NextResponse.json({ features })
  } catch (error) {
    console.error('Get features error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Only administrators can manage features' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { feature, enabled, config } = body

    if (!feature) {
      return NextResponse.json({ error: 'Feature is required' }, { status: 400 })
    }

    const validFeatures = Object.values(PREMIUM_FEATURES)
    if (!validFeatures.includes(feature as PremiumFeature)) {
      return NextResponse.json({ error: 'Invalid feature' }, { status: 400 })
    }

    await setFeatureEnabled(user.orgId, feature as PremiumFeature, enabled, config)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Set feature error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
