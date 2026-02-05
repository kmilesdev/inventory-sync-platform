import { getCurrentUser } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'
import { IntegrityChecker } from './integrity-checker'

export default async function AuditIntegrityPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  if (!['ADMIN'].includes(user.role)) {
    return (
      <div className="p-6 text-center text-red-600">
        Only administrators can access audit integrity checks.
      </div>
    )
  }

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.TAMPER_EVIDENT_LOGS)

  if (!enabled) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Audit Integrity Check</h2>
        <p className="text-gray-500">Tamper-evident audit logs are not enabled for your organization.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Audit Chain Integrity</h2>
        <p className="text-sm text-gray-500 mt-1">
          Verify the cryptographic hash chain of audit logs to detect tampering
        </p>
      </div>

      <IntegrityChecker />
    </div>
  )
}
