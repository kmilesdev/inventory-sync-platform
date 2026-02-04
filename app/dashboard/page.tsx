import { prisma } from '@/lib/db'

async function getStats() {
  const [itemCount, locationCount, holdCount, transferCount] = await Promise.all([
    prisma.item.count(),
    prisma.location.count(),
    prisma.hold.count({ where: { expiresAt: { gt: new Date() } } }),
    prisma.transfer.count({ where: { status: 'IN_TRANSIT' } }),
  ])

  const statusCounts = await prisma.item.groupBy({
    by: ['status'],
    _count: { id: true },
  })

  return { itemCount, locationCount, holdCount, transferCount, statusCounts }
}

export default async function DashboardPage() {
  const stats = await getStats()

  return (
    <div>
      <h2 className="text-lg font-medium text-gray-900 mb-4">Overview</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-lg shadow p-5">
          <div className="text-sm font-medium text-gray-500">Total Items</div>
          <div className="text-2xl font-bold text-gray-900">{stats.itemCount}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-5">
          <div className="text-sm font-medium text-gray-500">Locations</div>
          <div className="text-2xl font-bold text-gray-900">{stats.locationCount}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-5">
          <div className="text-sm font-medium text-gray-500">Active Holds</div>
          <div className="text-2xl font-bold text-amber-600">{stats.holdCount}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-5">
          <div className="text-sm font-medium text-gray-500">In Transit</div>
          <div className="text-2xl font-bold text-blue-600">{stats.transferCount}</div>
        </div>
      </div>

      <h3 className="text-md font-medium text-gray-900 mb-3">Inventory by Status</h3>
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Count</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {stats.statusCounts.map((s) => (
              <tr key={s.status}>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{s.status}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{s._count.id}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
