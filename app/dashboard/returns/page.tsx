import { prisma } from '@/lib/db'
import Link from 'next/link'
import { ReturnForm } from './return-form'

async function getReturns() {
  return prisma.inventoryEvent.findMany({
    where: { type: 'RETURNED' },
    include: {
      item: {
        include: { location: true },
      },
      location: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
}

async function getSoldItems() {
  return prisma.item.findMany({
    where: { status: 'SOLD' },
    include: { location: true },
    orderBy: { updatedAt: 'desc' },
    take: 100,
  })
}

async function getLocations() {
  return prisma.location.findMany({
    orderBy: { name: 'asc' },
  })
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function getOutcomeBadge(metadata: Record<string, unknown> | null) {
  const outcome = (metadata as Record<string, string>)?.returnOutcome
  if (outcome === 'RESTOCKED') {
    return <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">Restocked</span>
  }
  if (outcome === 'DAMAGED') {
    return <span className="px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">Damaged</span>
  }
  if (outcome === 'REFURBISH') {
    return <span className="px-2 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">Refurbish</span>
  }
  return <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">Unknown</span>
}

export default async function ReturnsPage() {
  const [returns, soldItems, locations] = await Promise.all([
    getReturns(),
    getSoldItems(),
    getLocations(),
  ])

  return (
    <div>
      <h2 className="text-lg font-medium text-gray-900 mb-4">Returns</h2>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reason</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Outcome</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Location</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {returns.map((event) => {
                  const metadata = event.metadata as Record<string, unknown> | null
                  return (
                    <tr key={event.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <Link
                          href={`/dashboard/items/${event.item.id}`}
                          className="text-blue-600 hover:text-blue-800 font-medium"
                        >
                          {event.item.sku}
                        </Link>
                        <div className="text-gray-500 text-xs">{event.item.title}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {(metadata?.returnReason as string) || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {getOutcomeBadge(metadata)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {event.location.name}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(event.createdAt)}
                      </td>
                    </tr>
                  )
                })}
                {returns.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-sm text-gray-500">
                      No returns recorded
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-md font-medium text-gray-900 mb-4">Process Return</h3>
            <ReturnForm soldItems={soldItems} locations={locations} />
          </div>
        </div>
      </div>
    </div>
  )
}
