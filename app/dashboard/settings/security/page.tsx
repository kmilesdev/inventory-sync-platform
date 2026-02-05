import { getCurrentUser } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'
import { getOrgSettings, getDataExports, getCustomPermissions } from '@/core/services/securityService'
import { SSOSettings } from './sso-settings'
import { IPAllowlist } from './ip-allowlist'
import { PermissionEditor } from './permission-editor'
import { DataExportPanel } from './data-export'
import Link from 'next/link'

export default async function SecuritySettingsPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  if (user.role !== 'ADMIN') {
    return (
      <div className="p-6 text-center text-red-600">
        Only administrators can access security settings.
      </div>
    )
  }

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.ADVANCED_SECURITY)

  if (!enabled) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Advanced Security</h2>
        <p className="text-gray-500">This premium feature is not enabled for your organization.</p>
      </div>
    )
  }

  const settings = await getOrgSettings(user.orgId)
  const exports = await getDataExports(user.orgId)
  const permissions = await getCustomPermissions(user.orgId)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Security Settings</h2>
          <p className="text-sm text-gray-500 mt-1">SSO, permissions, IP restrictions, and data export</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard/audit/integrity"
            className="text-sm text-blue-600 hover:text-blue-800"
          >
            Audit Integrity &rarr;
          </Link>
        </div>
      </div>

      <div className="grid gap-6">
        <SSOSettings 
          enabled={settings.ssoEnabled} 
          provider={settings.ssoProvider} 
        />
        
        <IPAllowlist ips={settings.ipAllowlist} />
        
        <PermissionEditor 
          byRole={permissions.byRole}
          allPermissions={permissions.allPermissions}
          allRoles={permissions.allRoles}
        />
        
        <DataExportPanel exports={exports} />
      </div>
    </div>
  )
}
