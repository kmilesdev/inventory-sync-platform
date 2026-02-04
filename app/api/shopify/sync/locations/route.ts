import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminToken } from '@/lib/api-auth'
import { syncLocations, isConfigured } from '@/connectors/shopify'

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
    const result = await syncLocations()
    return NextResponse.json({
      success: true,
      message: `Synced ${result.created} new locations, updated ${result.updated}`,
      ...result,
    })
  } catch (error) {
    console.error('Location sync error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error during sync' },
      { status: 500 }
    )
  }
}
