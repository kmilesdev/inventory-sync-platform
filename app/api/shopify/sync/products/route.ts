import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminToken } from '@/lib/api-auth'
import { syncProducts, isConfigured } from '@/connectors/shopify'

export async function POST(request: NextRequest) {
  const auth = verifyAdminToken(request)
  if (!auth.valid) {
    return auth.error
  }

  if (!isConfigured()) {
    return NextResponse.json(
      { error: 'Shopify not configured. Set SHOPIFY_SHOP_DOMAIN and SHOPIFY_ACCESS_TOKEN.' },
      { status: 400 }
    )
  }

  try {
    let defaultLocationId: string | undefined

    const contentType = request.headers.get('content-type')
    if (contentType?.includes('application/json')) {
      try {
        const body = await request.json()
        defaultLocationId = body.defaultLocationId
      } catch {
      }
    }

    const result = await syncProducts({ defaultLocationId })
    return NextResponse.json({
      success: true,
      message: `Created ${result.created} items, updated ${result.updated}, skipped ${result.skipped} (non one-of-one)`,
      ...result,
    })
  } catch (error) {
    console.error('Product sync error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error during sync' },
      { status: 500 }
    )
  }
}
