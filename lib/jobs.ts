import * as cron from 'node-cron'
import { logger } from './logger'
import { prisma } from './db'
import { shopifyConnector } from '@/connectors/shopify'
import { cleanupExpiredHolds } from '@/core/services/holdService'

interface Job {
  name: string
  schedule: string
  handler: () => Promise<void>
  enabled: boolean
}

const jobs: Job[] = [
  {
    name: 'nightly-sync',
    schedule: '0 2 * * *',
    enabled: !!process.env.SHOPIFY_ACCESS_TOKEN,
    handler: async () => {
      logger.info('Starting nightly sync job')
      
      try {
        if (!shopifyConnector.isConfigured()) {
          logger.warn('Shopify not configured, skipping sync')
          return
        }

        const locationResult = await shopifyConnector.pullLocations()
        logger.sync('shopify', 'locations', {
          created: locationResult.created,
          updated: locationResult.updated,
          errors: locationResult.errors.length,
        })

        const itemResult = await shopifyConnector.pullItemsOrCatalog()
        logger.sync('shopify', 'items', {
          created: itemResult.created,
          updated: itemResult.updated,
          skipped: itemResult.skipped,
          errors: itemResult.errors.length,
        })

        logger.info('Nightly sync completed')
      } catch (error) {
        logger.error('Nightly sync failed', error)
      }
    },
  },
  {
    name: 'nightly-reconcile',
    schedule: '0 3 * * *',
    enabled: !!process.env.SHOPIFY_ACCESS_TOKEN,
    handler: async () => {
      logger.info('Starting nightly reconciliation job')
      
      try {
        if (!shopifyConnector.isConfigured()) {
          logger.warn('Shopify not configured, skipping reconciliation')
          return
        }

        const result = await shopifyConnector.reconcile()
        
        logger.sync('shopify', 'reconcile', {
          matched: result.matched,
          mismatched: result.mismatched,
          missingLocal: result.missingLocal,
          missingExternal: result.missingExternal,
        })

        if (result.mismatched > 0 || result.missingLocal > 0 || result.missingExternal > 0) {
          const { reconcileService } = await import('@/core/services/reconcileService')
          
          const org = await prisma.org.findFirst()
          if (!org) {
            logger.error('No org found for drift report')
            return
          }

          type DriftIssueType = 'QUANTITY_MISMATCH' | 'MISSING_LOCAL' | 'MISSING_EXTERNAL' | 'STATUS_MISMATCH'
          
          const details = result.details.map(d => {
            let issueType: DriftIssueType = 'STATUS_MISMATCH'
            let suggestedFix: string | undefined
            let externalQty: number | undefined

            if (d.issue?.includes('not found in Shopify')) {
              issueType = 'MISSING_EXTERNAL'
              suggestedFix = 'Mark item as sold or remove from inventory'
            } else if (d.issue?.includes('not in local database')) {
              issueType = 'MISSING_LOCAL'
              suggestedFix = 'Import item from Shopify or ignore'
            } else if (d.issue?.includes('Quantity mismatch')) {
              issueType = 'QUANTITY_MISMATCH'
              const match = d.issue.match(/external=(\d+)/)
              externalQty = match ? parseInt(match[1]) : undefined
              suggestedFix = externalQty === 0 ? 'Mark item as sold' : 'Mark item as in stock'
            }

            return {
              itemId: d.itemId,
              externalId: d.externalId,
              issueType,
              description: d.issue || 'Unknown issue',
              suggestedFix,
              externalQty,
            }
          })

          await reconcileService.createDriftReport(
            org.id,
            'shopify',
            {
              matched: result.matched,
              mismatched: result.mismatched,
              missingLocal: result.missingLocal,
              missingExternal: result.missingExternal,
            },
            details
          )

          logger.warn('Reconciliation found discrepancies - drift report created', {
            details: result.details.slice(0, 10),
          })
        }

        logger.info('Nightly reconciliation completed')
      } catch (error) {
        logger.error('Nightly reconciliation failed', error)
      }
    },
  },
  {
    name: 'cleanup-expired-holds',
    schedule: '*/15 * * * *',
    enabled: true,
    handler: async () => {
      logger.debug('Running hold cleanup')
      
      try {
        const released = await cleanupExpiredHolds()
        
        if (released > 0) {
          logger.info('Cleaned up expired holds', { count: released })
        }
      } catch (error) {
        logger.error('Hold cleanup failed', error)
      }
    },
  },
  {
    name: 'cleanup-old-webhook-events',
    schedule: '0 4 * * 0',
    enabled: true,
    handler: async () => {
      logger.info('Starting webhook event cleanup')
      
      try {
        const thirtyDaysAgo = new Date()
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

        const result = await prisma.webhookEvent.deleteMany({
          where: {
            processedAt: { lt: thirtyDaysAgo },
          },
        })

        logger.info('Webhook event cleanup completed', { deleted: result.count })
      } catch (error) {
        logger.error('Webhook event cleanup failed', error)
      }
    },
  },
]

let scheduledJobs: cron.ScheduledTask[] = []

export function startJobRunner() {
  logger.info('Starting job runner')
  
  for (const job of jobs) {
    if (!job.enabled) {
      logger.debug(`Job ${job.name} is disabled, skipping`)
      continue
    }

    if (!cron.validate(job.schedule)) {
      logger.error(`Invalid cron schedule for job ${job.name}`, undefined, { schedule: job.schedule })
      continue
    }

    const task = cron.schedule(job.schedule, async () => {
      const startTime = Date.now()
      logger.info(`Job ${job.name} started`)
      
      try {
        await job.handler()
        const duration = Date.now() - startTime
        logger.info(`Job ${job.name} completed`, { durationMs: duration })
      } catch (error) {
        logger.error(`Job ${job.name} failed`, error)
      }
    })

    scheduledJobs.push(task)
    logger.info(`Scheduled job: ${job.name}`, { schedule: job.schedule })
  }

  logger.info('Job runner started', { jobCount: scheduledJobs.length })
}

export function stopJobRunner() {
  logger.info('Stopping job runner')
  
  for (const task of scheduledJobs) {
    task.stop()
  }
  
  scheduledJobs = []
  logger.info('Job runner stopped')
}

export async function runJobManually(jobName: string): Promise<{ success: boolean; error?: string }> {
  const job = jobs.find(j => j.name === jobName)
  
  if (!job) {
    return { success: false, error: `Job ${jobName} not found` }
  }

  try {
    await job.handler()
    return { success: true }
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }
  }
}

export function getJobList(): Array<{ name: string; schedule: string; enabled: boolean }> {
  return jobs.map(({ name, schedule, enabled }) => ({ name, schedule, enabled }))
}
