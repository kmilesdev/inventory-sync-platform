import { NextRequest, NextResponse } from 'next/server'
import { getConfig } from '@/lib/config'

export function verifyAdminToken(request: NextRequest): { valid: boolean; error?: NextResponse } {
  const config = getConfig()
  
  if (!config.adminApiToken) {
    return {
      valid: false,
      error: NextResponse.json(
        { error: 'ADMIN_API_TOKEN not configured on server' },
        { status: 500 }
      ),
    }
  }

  const authHeader = request.headers.get('authorization')
  
  if (!authHeader) {
    return {
      valid: false,
      error: NextResponse.json(
        { error: 'Missing Authorization header' },
        { status: 401 }
      ),
    }
  }

  const [scheme, token] = authHeader.split(' ')
  
  if (scheme.toLowerCase() !== 'bearer' || !token) {
    return {
      valid: false,
      error: NextResponse.json(
        { error: 'Invalid Authorization header format. Use: Bearer <token>' },
        { status: 401 }
      ),
    }
  }

  if (token !== config.adminApiToken) {
    return {
      valid: false,
      error: NextResponse.json(
        { error: 'Invalid admin token' },
        { status: 403 }
      ),
    }
  }

  return { valid: true }
}
