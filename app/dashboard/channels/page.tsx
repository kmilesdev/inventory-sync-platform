import { getCurrentUser } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'
import { getChannelStats } from '@/core/services/channelService'
import { prisma } from '@/lib/db'
import { ChannelList } from './channel-list'
import { SetupChannels } from './setup-channels'

export default async function ChannelsPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.MARKETPLACE_SYNDICATION)

  if (!enabled) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Marketplace Syndication</h2>
        <p className="text-gray-500">This premium feature is not enabled for your organization.</p>
      </div>
    )
  }

  const channels = await getChannelStats(user.orgId)
  const existingTypes = channels.map(c => c.type)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Marketplace Channels</h2>
        <p className="text-sm text-gray-500 mt-1">Manage multi-channel listings with automatic inventory sync</p>
      </div>

      {channels.length === 0 ? (
        <SetupChannels orgId={user.orgId} />
      ) : (
        <>
          <ChannelList channels={channels} />
          <SetupChannels orgId={user.orgId} existingTypes={existingTypes} />
        </>
      )}
    </div>
  )
}
