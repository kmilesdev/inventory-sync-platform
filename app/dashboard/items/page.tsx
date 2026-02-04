import { prisma } from '@/lib/db'
import Link from 'next/link'
import { ItemStatus } from '@prisma/client'
import { ItemFilters } from './item-filters'

type SearchParams = Promise<{
  location?: string
  status?: string
  category?: string
  size?: string
}>

async function getItems(searchParams: SearchParams) {
  const params = await searchParams
  const where: Record<string, unknown> = {}

  if (params.location) {
    where.locationId = params.location
  }
  if (params.status) {
    where.status = params.status as ItemStatus
  }
  if (params.category) {
    where.category = params.category
  }
  if (params.size) {
    where.size = params.size
  }

  return prisma.item.findMany({
    where,
    include: { location: true },
    orderBy: { createdAt: 'desc' },
    take: 100,
  })
}

async function getFilterOptions() {
  const [locations, categories, sizes] = await Promise.all([
    prisma.location.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.item.findMany({ select: { category: true }, distinct: ['category'], where: { category: { not: null } } }),
    prisma.item.findMany({ select: { size: true }, distinct: ['size'], where: { size: { not: null } } }),
  ])

  return {
    locations,
    categories: categories.map((c) => c.category).filter(Boolean) as string[],
    sizes: sizes.map((s) => s.size).filter(Boolean) as string[],
    statuses: Object.values(ItemStatus),
  }
}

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

export default async function ItemsPage({
  searchParams,
}: {
  searchParams: SearchParams
}) {
  const [items, filterOptions] = await Promise.all([
    getItems(searchParams),
    getFilterOptions(),
  ])

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-medium text-gray-900">Items</h2>
      </div>

      <ItemFilters options={filterOptions} />

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">SKU</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Title</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Location</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Size</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Price</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {items.map((item) => (
              <tr key={item.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <Link href={`/dashboard/items/${item.id}`} className="text-blue-600 hover:text-blue-800 font-medium">
                    {item.sku}
                  </Link>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{item.title}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(item.status)}`}>
                    {item.status}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{item.location.name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{item.category || '-'}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{item.size || '-'}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">${Number(item.price).toFixed(2)}</td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={7} className="px-6 py-8 text-center text-sm text-gray-500">
                  No items found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
