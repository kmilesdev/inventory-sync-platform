import { getCurrentUser } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { getOrgFeatures, PREMIUM_FEATURES } from '@/lib/featureFlags'
import { FeatureToggle } from './feature-toggle'
import Link from 'next/link'

const FEATURE_INFO = {
  [PREMIUM_FEATURES.PRICING_INTELLIGENCE]: {
    name: 'AI Pricing Intelligence',
    description: 'Get AI-powered pricing suggestions based on historical sales data, comparable items, and market trends.',
  },
  [PREMIUM_FEATURES.MARKETPLACE_SYNDICATION]: {
    name: 'Marketplace Syndication',
    description: 'List items across multiple channels (Shopify, eBay, StockX, GOAT) with automatic inventory sync.',
  },
  [PREMIUM_FEATURES.MOBILE_INTAKE]: {
    name: 'Mobile Intake Mode',
    description: 'Mobile-optimized intake screen with camera support and barcode/QR scanning.',
  },
  [PREMIUM_FEATURES.TAMPER_EVIDENT_LOGS]: {
    name: 'Tamper-Evident Audit Logs',
    description: 'Hash-chained audit logs with integrity verification for compliance requirements.',
  },
  [PREMIUM_FEATURES.ADVANCED_SECURITY]: {
    name: 'Advanced Security',
    description: 'SSO integration, granular permissions, IP allowlisting, and data export tools.',
  },
}

export default async function FeaturesPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  if (user.role !== 'ADMIN') {
    return (
      <div className="p-6 text-center text-red-600">
        Only administrators can manage premium features.
      </div>
    )
  }

  const currentFeatures = await getOrgFeatures(user.orgId)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Premium Features</h2>
          <p className="text-sm text-gray-500 mt-1">Enable or disable premium modules for your organization</p>
        </div>
        <Link
          href="/dashboard/settings/connectors"
          className="text-sm text-blue-600 hover:text-blue-800"
        >
          &larr; Connectors
        </Link>
      </div>

      <div className="grid gap-4">
        {Object.entries(PREMIUM_FEATURES).map(([key, feature]) => {
          const info = FEATURE_INFO[feature]
          const current = currentFeatures[feature]
          
          return (
            <FeatureToggle
              key={key}
              feature={feature}
              name={info.name}
              description={info.description}
              enabled={current?.enabled ?? false}
            />
          )
        })}
      </div>
    </div>
  )
}
