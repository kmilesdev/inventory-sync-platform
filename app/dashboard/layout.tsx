import Link from 'next/link'
import { getCurrentUser } from '@/lib/auth'

const navItems = [
  { href: '/dashboard', label: 'Overview' },
  { href: '/dashboard/intake', label: 'Intake' },
  { href: '/dashboard/locations', label: 'Locations' },
  { href: '/dashboard/items', label: 'Items' },
  { href: '/dashboard/transfers', label: 'Transfers' },
  { href: '/dashboard/holds', label: 'Holds' },
  { href: '/dashboard/reports', label: 'Reports' },
]

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await getCurrentUser()
  const userRole = user?.role || 'Guest'

  return (
    <div className="min-h-screen bg-gray-100">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-semibold text-gray-900">Inventory Admin</h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500">Role: {userRole}</span>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex space-x-1 bg-white rounded-lg shadow-sm p-1 mb-6">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>
        {children}
      </div>
    </div>
  )
}
