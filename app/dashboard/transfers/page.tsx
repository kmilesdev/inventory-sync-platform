import { prisma } from '@/lib/db'
import { TransferForm } from './transfer-form'
import { ReceiveButton } from './receive-button'

type SearchParams = Promise<{ itemId?: string }>

async function getTransfers() {
  return prisma.transfer.findMany({
    include: {
      item: true,
      fromLocation: true,
      toLocation: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
}

async function getFormData() {
  const [locations, availableItems] = await Promise.all([
    prisma.location.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.item.findMany({
      where: { status: 'IN_STOCK' },
      select: { id: true, sku: true, title: true, locationId: true },
      orderBy: { sku: 'asc' },
    }),
  ])
  return { locations, availableItems }
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'PENDING': return 'bg-yellow-100 text-yellow-800'
    case 'IN_TRANSIT': return 'bg-blue-100 text-blue-800'
    case 'RECEIVED': return 'bg-green-100 text-green-800'
    case 'CANCELLED': return 'bg-red-100 text-red-800'
    default: return 'bg-gray-100 text-gray-800'
  }
}

export default async function TransfersPage({
  searchParams,
}: {
  searchParams: SearchParams
}) {
  const [transfers, formData] = await Promise.all([
    getTransfers(),
    getFormData(),
  ])

  const params = await searchParams
  const preselectedItemId = params.itemId

  return (
    <div>
      <h2 className="text-lg font-medium text-gray-900 mb-4">Transfers</h2>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">From</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">To</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Created</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {transfers.map((transfer) => (
                  <tr key={transfer.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      <Link
                        href={`/dashboard/items/${transfer.item.id}`}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        {transfer.item.sku}
                      </Link>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {transfer.fromLocation.name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {transfer.toLocation.name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(transfer.status)}`}>
                        {transfer.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(transfer.createdAt)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm space-x-2">
                      <Link
                        href={`/dashboard/transfers/${transfer.id}`}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        View
                      </Link>
                      {transfer.status === 'IN_TRANSIT' && (
                        <ReceiveButton transferId={transfer.id} />
                      )}
                    </td>
                  </tr>
                ))}
                {transfers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-sm text-gray-500">
                      No transfers yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-md font-medium text-gray-900 mb-4">Create Transfer</h3>
            <TransferForm
              locations={formData.locations}
              items={formData.availableItems}
              preselectedItemId={preselectedItemId}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
