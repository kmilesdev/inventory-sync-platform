import { getCurrentUser } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'
import { ScanInput } from './scan-input'

export default async function ScanPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.MOBILE_INTAKE)

  if (!enabled) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Barcode Scanner</h2>
        <p className="text-gray-500">This premium feature is not enabled for your organization.</p>
      </div>
    )
  }

  return (
    <div className="max-w-lg mx-auto">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-gray-900">Scan Item</h2>
        <p className="text-sm text-gray-500">Scan a barcode or QR code to look up an item</p>
      </div>

      <ScanInput />
    </div>
  )
}
