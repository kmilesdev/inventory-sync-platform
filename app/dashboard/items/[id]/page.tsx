import { prisma } from '@/lib/db'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ItemStatus } from '@prisma/client'
import { getCurrentUser } from '@/lib/auth'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'
import { PricingPanel } from './pricing-panel'

function getStatusColor(status: ItemStatus): string {
  switch (status) {
    case 'IN_STOCK': return 'bg-green-100 text-green-800'
    case 'RESERVED': return 'bg-amber-100 text-amber-800'
    case 'SOLD': return 'bg-gray-100 text-gray-800'
    case 'IN_TRANSIT': return 'bg-blue-100 text-blue-800'
    case 'DAMAGED': return 'bg-red-100 text-red-800'
    case 'RETURNED': return 'bg-purple-100 text-purple-800'
    default: return 'bg-gray-100 text-gray-800'
  }
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export default async function ItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const user = await getCurrentUser()
  const pricingEnabled = user ? await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.PRICING_INTELLIGENCE) : false

  const item = await prisma.item.findUnique({
    where: { id },
    include: {
      location: true,
      holds: { where: { expiresAt: { gt: new Date() } } },
    },
  })

  if (!item) {
    notFound()
  }

  const events = await prisma.inventoryEvent.findMany({
    where: { itemId: id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })

  return (
    <div>
      <div className="flex items-center gap-4 mb-4">
        <Link href="/dashboard/items" className="text-gray-500 hover:text-gray-700">
          &larr; Back
        </Link>
        <h2 className="text-lg font-medium text-gray-900">{item.sku}</h2>
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(item.status)}`}>
          {item.status}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-md font-medium text-gray-900 mb-4">Item Details</h3>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-gray-500">Title</dt>
                <dd className="text-gray-900 font-medium">{item.title}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Location</dt>
                <dd className="text-gray-900">{item.location.name}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Category</dt>
                <dd className="text-gray-900">{item.category || '-'}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Size</dt>
                <dd className="text-gray-900">{item.size || '-'}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Condition</dt>
                <dd className="text-gray-900">{item.condition || '-'}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Condition Grade</dt>
                <dd className="text-gray-900">{item.conditionGrade || '-'}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Sub-Location</dt>
                <dd className="text-gray-900">{item.subStatus || '-'}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Price</dt>
                <dd className="text-gray-900 font-medium">${Number(item.price).toFixed(2)}</dd>
              </div>
              {item.cost && (
                <div>
                  <dt className="text-gray-500">Cost</dt>
                  <dd className="text-gray-900">${Number(item.cost).toFixed(2)}</dd>
                </div>
              )}
            </dl>

            {item.authenticationNotes && (
              <div className="mt-4 pt-4 border-t border-gray-200">
                <dt className="text-gray-500 text-sm mb-1">Authentication Notes</dt>
                <dd className="text-gray-900 text-sm whitespace-pre-wrap">{item.authenticationNotes}</dd>
              </div>
            )}
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-md font-medium text-gray-900 mb-4">Event History</h3>
            <div className="space-y-3">
              {events.map((event) => (
                <div key={event.id} className="flex items-start gap-3 text-sm">
                  <div className="w-24 flex-shrink-0 text-gray-500">
                    {formatDate(event.createdAt)}
                  </div>
                  <div className="flex-1">
                    <span className="font-medium text-gray-900">{event.type}</span>
                    {event.source && (
                      <span className="text-gray-500 ml-2">via {event.source}</span>
                    )}
                  </div>
                </div>
              ))}
              {events.length === 0 && (
                <p className="text-sm text-gray-500">No events recorded</p>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {item.photos && Array.isArray(item.photos) && item.photos.length > 0 ? (
            <div className="space-y-2">
              {(item.photos as string[]).map((url, idx) => (
                <img
                  key={idx}
                  src={url}
                  alt={`${item.title} photo ${idx + 1}`}
                  className="w-full rounded-lg object-cover"
                />
              ))}
            </div>
          ) : (
            <div className="bg-gray-200 rounded-lg aspect-square flex items-center justify-center">
              <span className="text-gray-500 text-sm">No photos</span>
            </div>
          )}

          {item.holds.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <h4 className="text-sm font-medium text-amber-800 mb-2">Active Hold</h4>
              <p className="text-sm text-amber-700">
                Expires: {formatDate(item.holds[0].expiresAt)}
              </p>
              {item.holds[0].reason && (
                <p className="text-sm text-amber-600 mt-1">{item.holds[0].reason}</p>
              )}
            </div>
          )}

          <div className="bg-white rounded-lg shadow p-4">
            <h4 className="text-sm font-medium text-gray-900 mb-3">Actions</h4>
            <div className="space-y-2">
              <Link
                href={`/dashboard/items/${item.id}/print`}
                className="block w-full text-center px-4 py-2 bg-gray-600 text-white text-sm font-medium rounded-md hover:bg-gray-700"
              >
                Print Label
              </Link>
              {item.status === 'IN_STOCK' && (
                <Link
                  href={`/dashboard/transfers?itemId=${item.id}`}
                  className="block w-full text-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700"
                >
                  Create Transfer
                </Link>
              )}
            </div>
          </div>

          <PricingPanel
            itemId={item.id}
            currentPrice={Number(item.price)}
            featureEnabled={pricingEnabled}
          />
        </div>
      </div>
    </div>
  )
}
