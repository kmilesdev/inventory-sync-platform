import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { updateIPAllowlist } from '@/core/services/securityService'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'

export async function POST(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Only administrators can configure IP allowlist' }, { status: 403 })
  }

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.ADVANCED_SECURITY)
  if (!enabled) {
    return NextResponse.json({ error: 'Advanced security not enabled' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { ips } = body

    if (!Array.isArray(ips)) {
      return NextResponse.json({ error: 'ips must be an array' }, { status: 400 })
    }

    await updateIPAllowlist(user.orgId, ips)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('IP allowlist error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
