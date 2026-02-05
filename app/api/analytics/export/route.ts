import { NextRequest, NextResponse } from 'next/server'
import { getExecutiveAnalytics, analyticsToCSV, AnalyticsFilters } from '@/core/services/analyticsService'
import { getCurrentUser } from '@/lib/auth'

export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!['ADMIN', 'MANAGER', 'AUDITOR'].includes(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const searchParams = request.nextUrl.searchParams
  
  const filters: AnalyticsFilters = {}
  
  const startDate = searchParams.get('startDate')
  if (startDate) {
    filters.startDate = new Date(startDate)
  }
  
  const endDate = searchParams.get('endDate')
  if (endDate) {
    filters.endDate = new Date(endDate + 'T23:59:59.999Z')
  }
  
  const locationId = searchParams.get('locationId')
  if (locationId) {
    filters.locationId = locationId
  }
  
  const category = searchParams.get('category')
  if (category) {
    filters.category = category
  }

  try {
    const analytics = await getExecutiveAnalytics(filters)
    const csv = analyticsToCSV(analytics)
    
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="analytics-${new Date().toISOString().split('T')[0]}.csv"`,
      },
    })
  } catch (error) {
    console.error('Export error:', error)
    return NextResponse.json({ error: 'Failed to export analytics' }, { status: 500 })
  }
}
