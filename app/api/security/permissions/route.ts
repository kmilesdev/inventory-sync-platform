import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { updateRolePermissions, getCustomPermissions } from '@/core/services/securityService'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'

export async function GET() {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Only administrators can view permissions' }, { status: 403 })
  }

  try {
    const permissions = await getCustomPermissions(user.orgId)
    return NextResponse.json(permissions)
  } catch (error) {
    console.error('Get permissions error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Only administrators can update permissions' }, { status: 403 })
  }

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.ADVANCED_SECURITY)
  if (!enabled) {
    return NextResponse.json({ error: 'Advanced security not enabled' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { role, permissions } = body

    if (!role || !Array.isArray(permissions)) {
      return NextResponse.json({ error: 'role and permissions array are required' }, { status: 400 })
    }

    await updateRolePermissions(user.orgId, role, permissions)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Update permissions error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
