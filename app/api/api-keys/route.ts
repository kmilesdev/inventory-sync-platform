import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { createApiKey, revokeApiKey, API_PERMISSIONS } from '@/core/services/apiKeyService'

export async function POST(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Only administrators can create API keys' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { name, permissions, expiresAt } = body

    if (!name || !permissions || permissions.length === 0) {
      return NextResponse.json({ error: 'Name and permissions are required' }, { status: 400 })
    }

    const validPerms = Object.keys(API_PERMISSIONS)
    const invalidPerms = permissions.filter((p: string) => !validPerms.includes(p))
    if (invalidPerms.length > 0) {
      return NextResponse.json({ error: `Invalid permissions: ${invalidPerms.join(', ')}` }, { status: 400 })
    }

    const result = await createApiKey(
      user.orgId,
      name,
      permissions,
      expiresAt ? new Date(expiresAt) : undefined
    )

    return NextResponse.json({ key: result.key, prefix: result.prefix })
  } catch (error) {
    console.error('Create API key error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Only administrators can revoke API keys' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { id } = body

    if (!id) {
      return NextResponse.json({ error: 'API key ID is required' }, { status: 400 })
    }

    await revokeApiKey(id, user.orgId)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Revoke API key error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
