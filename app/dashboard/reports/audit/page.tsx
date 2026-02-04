import { prisma } from '@/lib/db'
import { InventoryEventType } from '@prisma/client'
import Link from 'next/link'

interface SearchParams {
  type?: string
  source?: string
  itemId?: string
  locationId?: string
  page?: string
}

const PAGE_SIZE = 50

const eventTypeColors: Record<InventoryEventType, string> = {
  CREATED: 'bg-green-100 text-green-800',
  UPDATED: 'bg-blue-100 text-blue-800',
  RESERVED: 'bg-amber-100 text-amber-800',
  RELEASED: 'bg-purple-100 text-purple-800',
  SOLD: 'bg-gray-100 text-gray-800',
  RETURNED: 'bg-cyan-100 text-cyan-800',
  TRANSFERRED_OUT: 'bg-orange-100 text-orange-800',
  TRANSFERRED_IN: 'bg-teal-100 text-teal-800',
  ADJUSTED: 'bg-red-100 text-red-800',
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date)
}

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams
  const page = parseInt(params.page || '1')
  const skip = (page - 1) * PAGE_SIZE

  const where: {
    type?: InventoryEventType
    source?: string
    itemId?: string
    locationId?: string
  } = {}

  if (params.type && Object.keys(eventTypeColors).includes(params.type)) {
    where.type = params.type as InventoryEventType
  }
  if (params.source) {
    where.source = params.source
  }
  if (params.itemId) {
    where.itemId = params.itemId
  }
  if (params.locationId) {
    where.locationId = params.locationId
  }

  const [events, totalCount, locations, sources] = await Promise.all([
    prisma.inventoryEvent.findMany({
      where,
      include: {
        item: true,
        location: true,
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: PAGE_SIZE,
    }),
    prisma.inventoryEvent.count({ where }),
    prisma.location.findMany({ orderBy: { name: 'asc' } }),
    prisma.inventoryEvent.findMany({
      where: { source: { not: null } },
      distinct: ['source'],
      select: { source: true },
    }),
  ])

  const totalPages = Math.ceil(totalCount / PAGE_SIZE)
  const uniqueSources = sources.map(s => s.source).filter(Boolean) as string[]

  function buildUrl(newParams: Partial<SearchParams>): string {
    const merged = { ...params, ...newParams }
    const query = new URLSearchParams()
    Object.entries(merged).forEach(([key, value]) => {
      if (value && value !== 'all') query.set(key, value)
    })
    return `/dashboard/reports/audit${query.toString() ? `?${query.toString()}` : ''}`
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/reports" className="text-gray-500 hover:text-gray-700">
          &larr; Back to Reports
        </Link>
        <h2 className="text-lg font-medium text-gray-900">Audit Log</h2>
        <span className="text-sm text-gray-500">({totalCount} events)</span>
      </div>

      <div className="bg-white rounded-lg shadow p-4">
        <form className="flex flex-wrap gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Event Type</label>
            <select
              name="type"
              defaultValue={params.type || 'all'}
              className="block w-40 rounded-md border-gray-300 text-sm"
              onChange={(e) => {
                const url = buildUrl({ type: e.target.value, page: '1' })
                window.location.href = url
              }}
            >
              <option value="all">All Types</option>
              {Object.keys(eventTypeColors).map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Source</label>
            <select
              name="source"
              defaultValue={params.source || 'all'}
              className="block w-40 rounded-md border-gray-300 text-sm"
            >
              <option value="all">All Sources</option>
              {uniqueSources.map(source => (
                <option key={source} value={source}>{source}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Location</label>
            <select
              name="locationId"
              defaultValue={params.locationId || 'all'}
              className="block w-40 rounded-md border-gray-300 text-sm"
            >
              <option value="all">All Locations</option>
              {locations.map(loc => (
                <option key={loc.id} value={loc.id}>{loc.name}</option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700"
            >
              Filter
            </button>
          </div>

          {(params.type || params.source || params.locationId || params.itemId) && (
            <div className="flex items-end">
              <Link
                href="/dashboard/reports/audit"
                className="px-4 py-2 text-gray-600 text-sm hover:text-gray-900"
              >
                Clear Filters
              </Link>
            </div>
          )}
        </form>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Timestamp</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Location</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Source</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Metadata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {events.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-gray-500">
                  No events found
                </td>
              </tr>
            ) : (
              events.map((event) => (
                <tr key={event.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm text-gray-500 font-mono whitespace-nowrap">
                    {formatDate(event.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${eventTypeColors[event.type]}`}>
                      {event.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {event.item ? (
                      <Link
                        href={`/dashboard/items/${event.item.id}`}
                        className="text-blue-600 hover:text-blue-800 font-mono"
                      >
                        {event.item.sku}
                      </Link>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-900">
                    {event.location?.name || '-'}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500">
                    {event.source || '-'}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500 font-mono text-xs max-w-xs truncate">
                    {event.metadata ? JSON.stringify(event.metadata) : '-'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-500">
            Page {page} of {totalPages}
          </div>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={buildUrl({ page: (page - 1).toString() })}
                className="px-3 py-1 text-sm bg-gray-100 rounded hover:bg-gray-200"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={buildUrl({ page: (page + 1).toString() })}
                className="px-3 py-1 text-sm bg-gray-100 rounded hover:bg-gray-200"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
