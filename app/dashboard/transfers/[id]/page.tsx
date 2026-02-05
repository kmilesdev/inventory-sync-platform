import { prisma } from '@/lib/db'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ReceiveButton } from '../receive-button'

type PageParams = Promise<{ id: string }>

async function getTransferWithHistory(id: string) {
  const transfer = await prisma.transfer.findUnique({
    where: { id },
    include: {
      item: true,
      fromLocation: true,
      toLocation: true,
    },
  })

  if (!transfer) return null

  const events = await prisma.inventoryEvent.findMany({
    where: {
      itemId: transfer.itemId,
      type: { in: ['TRANSFERRED_OUT', 'TRANSFERRED_IN'] },
    },
    include: {
      location: true,
    },
    orderBy: { createdAt: 'desc' },
  })

  const transferEvents = events.filter((e) => {
    const metadata = e.metadata as Record<string, unknown> | null
    return metadata?.transferId === id
  })

  return { transfer, events: transferEvents }
}

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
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

function getEventIcon(type: string) {
  if (type === 'TRANSFERRED_OUT') {
    return (
      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 text-blue-600">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
        </svg>
      </div>
    )
  }
  return (
    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-green-100 text-green-600">
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
      </svg>
    </div>
  )
}

export default async function TransferDetailPage({
  params,
}: {
  params: PageParams
}) {
  const resolvedParams = await params
  const data = await getTransferWithHistory(resolvedParams.id)

  if (!data) {
    notFound()
  }

  const { transfer, events } = data

  return (
    <div>
      <div className="mb-6">
        <Link href="/dashboard/transfers" className="text-blue-600 hover:text-blue-800 text-sm">
          &larr; Back to Transfers
        </Link>
      </div>

      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Transfer Details</h2>
            <p className="text-sm text-gray-500 mt-1">ID: {transfer.id}</p>
          </div>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(transfer.status)}`}>
            {transfer.status}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1">Item</label>
            <Link
              href={`/dashboard/items/${transfer.item.id}`}
              className="text-blue-600 hover:text-blue-800 font-medium"
            >
              {transfer.item.sku}
            </Link>
            <div className="text-sm text-gray-600">{transfer.item.title}</div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1">From Location</label>
            <div className="font-medium text-gray-900">{transfer.fromLocation.name}</div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1">To Location</label>
            <div className="font-medium text-gray-900">{transfer.toLocation.name}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1">Created</label>
            <div className="text-gray-900">{formatDateTime(transfer.createdAt)}</div>
          </div>

          {transfer.receivedAt && (
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Received</label>
              <div className="text-gray-900">{formatDateTime(transfer.receivedAt)}</div>
            </div>
          )}

          {transfer.status === 'IN_TRANSIT' && (
            <div className="flex items-end">
              <ReceiveButton transferId={transfer.id} />
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Chain of Custody</h3>

        {events.length === 0 ? (
          <p className="text-gray-500 text-sm">No custody events recorded yet.</p>
        ) : (
          <div className="relative">
            <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-200" />

            <div className="space-y-6">
              {events.map((event, index) => {
                const metadata = event.metadata as Record<string, unknown> | null
                return (
                  <div key={event.id} className="relative flex items-start pl-12">
                    <div className="absolute left-0">
                      {getEventIcon(event.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-gray-900">
                          {event.type === 'TRANSFERRED_OUT' ? 'Shipped from' : 'Received at'}{' '}
                          {event.location.name}
                        </p>
                        <span className="text-xs text-gray-500">
                          {formatDateTime(event.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        Source: {event.source}
                      </p>
                      {metadata && (
                        <div className="mt-2 text-xs text-gray-400">
                          {event.type === 'TRANSFERRED_OUT' && metadata.toLocationId && (
                            <span>Destination: {transfer.toLocation.name}</span>
                          )}
                          {event.type === 'TRANSFERRED_IN' && metadata.fromLocationId && (
                            <span>Origin: {transfer.fromLocation.name}</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {transfer.status === 'IN_TRANSIT' && (
          <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-sm text-amber-800">
              This transfer is currently in transit. The chain of custody will be updated when the item is received.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
