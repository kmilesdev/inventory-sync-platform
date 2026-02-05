import { NextRequest, NextResponse } from 'next/server'
import { validateApiKey, hasPermission } from '@/core/services/apiKeyService'

export interface ApiAuthResult {
  authenticated: boolean
  orgId?: string
  permissions?: string[]
  error?: string
}

export async function authenticateApiRequest(
  request: NextRequest
): Promise<ApiAuthResult> {
  const authHeader = request.headers.get('authorization')
  
  if (!authHeader) {
    return { authenticated: false, error: 'Missing Authorization header' }
  }

  const [scheme, token] = authHeader.split(' ')
  
  if (scheme !== 'Bearer' || !token) {
    return { authenticated: false, error: 'Invalid Authorization header format. Use: Bearer <api_key>' }
  }

  const result = await validateApiKey(token)
  
  if (!result.valid) {
    return { authenticated: false, error: result.error }
  }

  return {
    authenticated: true,
    orgId: result.orgId,
    permissions: result.permissions,
  }
}

export function requirePermission(
  auth: ApiAuthResult,
  required: string | string[]
): NextResponse | null {
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: 401 })
  }

  if (!hasPermission(auth.permissions || [], required)) {
    return NextResponse.json(
      { error: `Missing required permission: ${Array.isArray(required) ? required.join(', ') : required}` },
      { status: 403 }
    )
  }

  return null
}
