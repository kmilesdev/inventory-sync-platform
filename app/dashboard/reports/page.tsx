import { prisma } from '@/lib/db'
import Link from 'next/link'

interface SellThroughData {
  location: string
  category: string
  totalItems: number
  soldItems: number
  sellThrough: number
}

interface DaysToSellData {
  category: string
  avgDays: number
  itemCount: number
}

async function getSellThroughByLocationAndCategory(): Promise<SellThroughData[]> {
  const items = await prisma.item.findMany({
    include: { location: true },
  })

  const grouped = new Map<string, { total: number; sold: number }>()

  for (const item of items) {
    const key = `${item.location.name}|${item.category || 'Uncategorized'}`
    const current = grouped.get(key) || { total: 0, sold: 0 }
    current.total++
    if (item.status === 'SOLD') current.sold++
    grouped.set(key, current)
  }

  const results: SellThroughData[] = []
  grouped.forEach((data, key) => {
    const [location, category] = key.split('|')
    results.push({
      location,
      category,
      totalItems: data.total,
      soldItems: data.sold,
      sellThrough: data.total > 0 ? Math.round((data.sold / data.total) * 100) : 0,
    })
  })

  return results.sort((a, b) => b.sellThrough - a.sellThrough)
}

async function getDaysToSellByCategory(): Promise<DaysToSellData[]> {
  const soldItems = await prisma.item.findMany({
    where: { status: 'SOLD' },
    include: {
      events: {
        where: { type: { in: ['CREATED', 'SOLD'] } },
        orderBy: { createdAt: 'asc' },
      },
    },
  })

  const categoryDays = new Map<string, number[]>()

  for (const item of soldItems) {
    const createdEvent = item.events.find(e => e.type === 'CREATED')
    const soldEvent = item.events.find(e => e.type === 'SOLD')

    if (createdEvent && soldEvent) {
      const days = Math.ceil(
        (soldEvent.createdAt.getTime() - createdEvent.createdAt.getTime()) / (1000 * 60 * 60 * 24)
      )
      const category = item.category || 'Uncategorized'
      const current = categoryDays.get(category) || []
      current.push(days)
      categoryDays.set(category, current)
    }
  }

  const results: DaysToSellData[] = []
  categoryDays.forEach((days, category) => {
    const avg = days.reduce((a, b) => a + b, 0) / days.length
    results.push({
      category,
      avgDays: Math.round(avg * 10) / 10,
      itemCount: days.length,
    })
  })

  return results.sort((a, b) => a.avgDays - b.avgDays)
}

async function getCancellationRiskCount(): Promise<number> {
  const events = await prisma.inventoryEvent.findMany({
    where: {
      type: 'UPDATED',
      metadata: {
        path: ['action'],
        equals: 'double_sell_prevented',
      },
    },
  })

  return events.length
}

async function getDoubleSellPreventedEvents() {
  return prisma.inventoryEvent.findMany({
    where: {
      OR: [
        {
          metadata: {
            path: ['action'],
            equals: 'double_sell_prevented',
          },
        },
        {
          metadata: {
            path: ['holdConflict'],
            equals: true,
          },
        },
      ],
    },
    include: { item: true },
    orderBy: { createdAt: 'desc' },
    take: 20,
  })
}

export default async function ReportsPage() {
  const [sellThrough, daysToSell, cancellationRisk, doubleSellEvents] = await Promise.all([
    getSellThroughByLocationAndCategory(),
    getDaysToSellByCategory(),
    getCancellationRiskCount(),
    getDoubleSellPreventedEvents(),
  ])

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium text-gray-900">Reports</h2>
        <div className="flex gap-4">
          <Link
            href="/dashboard/reports/executive"
            className="px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700"
          >
            Executive Dashboard
          </Link>
          <Link
            href="/dashboard/reports/drift"
            className="text-sm text-blue-600 hover:text-blue-800"
          >
            Drift Reports &rarr;
          </Link>
          <Link
            href="/dashboard/reports/audit"
            className="text-sm text-blue-600 hover:text-blue-800"
          >
            Audit Log &rarr;
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-md font-medium text-gray-900 mb-4">Sell-Through by Location & Category</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead>
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Location</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Sold</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Sell-Through</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {sellThrough.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-gray-500">
                    No data available
                  </td>
                </tr>
              ) : (
                sellThrough.map((row, i) => (
                  <tr key={i}>
                    <td className="px-4 py-3 text-sm text-gray-900">{row.location}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{row.category}</td>
                    <td className="px-4 py-3 text-sm text-gray-900 text-right">{row.totalItems}</td>
                    <td className="px-4 py-3 text-sm text-gray-900 text-right">{row.soldItems}</td>
                    <td className="px-4 py-3 text-right">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                        row.sellThrough >= 50 ? 'bg-green-100 text-green-800' :
                        row.sellThrough >= 25 ? 'bg-amber-100 text-amber-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {row.sellThrough}%
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-md font-medium text-gray-900 mb-4">Days to Sell by Category</h3>
          <div className="space-y-3">
            {daysToSell.length === 0 ? (
              <p className="text-sm text-gray-500">No sold items to analyze</p>
            ) : (
              daysToSell.map((row, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                  <div>
                    <span className="text-sm font-medium text-gray-900">{row.category}</span>
                    <span className="text-xs text-gray-500 ml-2">({row.itemCount} items)</span>
                  </div>
                  <span className={`text-sm font-medium ${
                    row.avgDays <= 14 ? 'text-green-600' :
                    row.avgDays <= 30 ? 'text-amber-600' :
                    'text-red-600'
                  }`}>
                    {row.avgDays} days
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-md font-medium text-gray-900 mb-4">Cancellation Risk</h3>
          <div className="flex items-center gap-4 mb-4">
            <div className="text-4xl font-bold text-gray-900">{cancellationRisk}</div>
            <div className="text-sm text-gray-500">
              Double-sell attempts prevented
            </div>
          </div>
          {cancellationRisk > 0 && (
            <div className={`p-3 rounded-lg ${
              cancellationRisk >= 10 ? 'bg-red-50 border border-red-200' :
              cancellationRisk >= 5 ? 'bg-amber-50 border border-amber-200' :
              'bg-green-50 border border-green-200'
            }`}>
              <p className={`text-sm ${
                cancellationRisk >= 10 ? 'text-red-700' :
                cancellationRisk >= 5 ? 'text-amber-700' :
                'text-green-700'
              }`}>
                {cancellationRisk >= 10 ? 'High conflict rate - review hold policies' :
                 cancellationRisk >= 5 ? 'Moderate conflicts detected' :
                 'Low conflict rate'}
              </p>
            </div>
          )}

          {doubleSellEvents.length > 0 && (
            <div className="mt-4">
              <h4 className="text-sm font-medium text-gray-700 mb-2">Recent Conflicts</h4>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {doubleSellEvents.slice(0, 5).map((event) => (
                  <div key={event.id} className="text-xs text-gray-600 py-1 border-b border-gray-100">
                    <span className="font-mono">{event.item.sku}</span>
                    <span className="text-gray-400 ml-2">
                      {new Intl.DateTimeFormat('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      }).format(event.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
