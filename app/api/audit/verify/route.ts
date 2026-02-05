import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { verifyAuditChainIntegrity } from '@/core/services/auditService'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'

export async function POST() {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Only administrators can verify audit integrity' }, { status: 403 })
  }

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.TAMPER_EVIDENT_LOGS)
  if (!enabled) {
    return NextResponse.json({ error: 'Tamper-evident logs not enabled' }, { status: 403 })
  }

  try {
    const result = await verifyAuditChainIntegrity(user.orgId)
    return NextResponse.json(result)
  } catch (error) {
    console.error('Audit verification error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
