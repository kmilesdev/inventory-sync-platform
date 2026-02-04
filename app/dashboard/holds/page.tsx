import { prisma } from '@/lib/db'
import Link from 'next/link'
import { ReleaseButton } from './release-button'

async function getActiveHolds() {
  return prisma.hold.findMany({
    where: { expiresAt: { gt: new Date() } },
    include: {
      item: {
        include: { location: true },
      },
    },
    orderBy: { expiresAt: 'asc' },
  })
}

async function getExpiredHolds() {
  return prisma.hold.findMany({
    where: { expiresAt: { lte: new Date() } },
    include: {
      item: {
        include: { location: true },
      },
    },
    orderBy: { expiresAt: 'desc' },
    take: 10,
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

function getTimeRemaining(expiresAt: Date): string {
  const now = new Date()
  const diff = expiresAt.getTime() - now.getTime()

  if (diff <= 0) return 'Expired'

  const minutes = Math.floor(diff / 60000)
  if (minutes < 60) return `${minutes}m remaining`

  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  return `${hours}h ${remainingMinutes}m remaining`
}

export default async function HoldsPage() {
  const [activeHolds, expiredHolds] = await Promise.all([
    getActiveHolds(),
    getExpiredHolds(),
  ])

  return (
    <div>
      <h2 className="text-lg font-medium text-gray-900 mb-4">Active Holds</h2>

      <div className="bg-white rounded-lg shadow overflow-hidden mb-8">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Location</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reason</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Expires</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Time Left</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {activeHolds.map((hold) => (
              <tr key={hold.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <Link
                    href={`/dashboard/items/${hold.item.id}`}
                    className="text-blue-600 hover:text-blue-800 font-medium"
                  >
                    {hold.item.sku}
                  </Link>
                  <div className="text-gray-500 text-xs">{hold.item.title}</div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                  {hold.item.location.name}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                  {hold.reason || '-'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {formatDate(hold.expiresAt)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className="text-amber-600 font-medium">
                    {getTimeRemaining(hold.expiresAt)}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <ReleaseButton itemId={hold.itemId} />
                </td>
              </tr>
            ))}
            {activeHolds.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-8 text-center text-sm text-gray-500">
                  No active holds
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {expiredHolds.length > 0 && (
        <>
          <h3 className="text-md font-medium text-gray-700 mb-3">Recently Expired</h3>
          <div className="bg-white rounded-lg shadow overflow-hidden opacity-75">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reason</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Expired At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {expiredHolds.map((hold) => (
                  <tr key={hold.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {hold.item.sku}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {hold.reason || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(hold.expiresAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
