import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUser, logout } from '@/lib/auth'
import { prisma } from '@/lib/db'

const baseNavItems = [
  { href: '/dashboard', label: 'Overview', roles: null },
  { href: '/dashboard/intake', label: 'Intake', roles: ['ADMIN', 'MANAGER', 'INTAKE'] },
  { href: '/dashboard/locations', label: 'Locations', roles: null },
  { href: '/dashboard/items', label: 'Items', roles: null },
  { href: '/dashboard/transfers', label: 'Transfers', roles: null },
  { href: '/dashboard/returns', label: 'Returns', roles: ['ADMIN', 'MANAGER', 'CASHIER'] },
  { href: '/dashboard/holds', label: 'Holds', roles: ['ADMIN', 'MANAGER'] },
  { href: '/dashboard/pricing', label: 'Pricing', roles: ['ADMIN', 'MANAGER'] },
  { href: '/dashboard/channels', label: 'Channels', roles: ['ADMIN', 'MANAGER'] },
  { href: '/dashboard/reports', label: 'Reports', roles: ['ADMIN', 'MANAGER', 'AUDITOR'] },
  { href: '/dashboard/settings/connectors', label: 'Settings', roles: ['ADMIN', 'MANAGER'] },
]

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await getCurrentUser()

  if (!user) {
    redirect('/login')
  }

  const org = await prisma.org.findUnique({
    where: { id: user.orgId },
    select: { name: true },
  })

  const navItems = baseNavItems.filter(
    (item) => item.roles === null || item.roles.includes(user.role)
  )

  async function handleLogout() {
    'use server'
    await logout()
    redirect('/login')
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-semibold text-gray-900">Inventory Admin</h1>
              {org && (
                <span className="ml-4 px-2 py-1 text-xs font-medium text-blue-700 bg-blue-100 rounded">
                  {org.name}
                </span>
              )}
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">{user.email}</span>
              <span className="text-sm text-gray-500">({user.role})</span>
              <form action={handleLogout}>
                <button
                  type="submit"
                  className="text-sm text-gray-500 hover:text-gray-700"
                >
                  Logout
                </button>
              </form>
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
