import { prisma } from '@/lib/db'

export const PREMIUM_FEATURES = {
  PRICING_INTELLIGENCE: 'pricing_intelligence',
  MARKETPLACE_SYNDICATION: 'marketplace_syndication',
  MOBILE_INTAKE: 'mobile_intake',
  TAMPER_EVIDENT_LOGS: 'tamper_evident_logs',
  ADVANCED_SECURITY: 'advanced_security',
} as const

export type PremiumFeature = typeof PREMIUM_FEATURES[keyof typeof PREMIUM_FEATURES]

export async function isFeatureEnabled(
  orgId: string,
  feature: PremiumFeature
): Promise<boolean> {
  const orgFeature = await prisma.orgFeature.findUnique({
    where: { orgId_feature: { orgId, feature } },
  })
  return orgFeature?.enabled ?? false
}

export async function getFeatureConfig<T = Record<string, unknown>>(
  orgId: string,
  feature: PremiumFeature
): Promise<{ enabled: boolean; config: T | null }> {
  const orgFeature = await prisma.orgFeature.findUnique({
    where: { orgId_feature: { orgId, feature } },
  })
  return {
    enabled: orgFeature?.enabled ?? false,
    config: (orgFeature?.config as T) ?? null,
  }
}

export async function setFeatureEnabled(
  orgId: string,
  feature: PremiumFeature,
  enabled: boolean,
  config?: Record<string, unknown>
) {
  return prisma.orgFeature.upsert({
    where: { orgId_feature: { orgId, feature } },
    create: { orgId, feature, enabled, config },
    update: { enabled, ...(config && { config }) },
  })
}

export async function getOrgFeatures(orgId: string) {
  const features = await prisma.orgFeature.findMany({
    where: { orgId },
  })
  
  const featureMap: Record<string, { enabled: boolean; config: unknown }> = {}
  for (const f of features) {
    featureMap[f.feature] = { enabled: f.enabled, config: f.config }
  }
  
  return featureMap
}

export interface PricingConfig {
  approvalThresholdPercent: number
  useSeasonality: boolean
  lookbackDays: number
}

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  approvalThresholdPercent: 15,
  useSeasonality: true,
  lookbackDays: 90,
}
