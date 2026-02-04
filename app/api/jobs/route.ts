import { NextRequest, NextResponse } from 'next/server'
import { getConfig } from '@/lib/config'
import { runJobManually, getJobList } from '@/lib/jobs'
import { logger } from '@/lib/logger'

export async function GET() {
  const jobs = getJobList()
  return NextResponse.json({ jobs })
}

export async function POST(request: NextRequest) {
  const config = getConfig()
  const authHeader = request.headers.get('authorization')
  
  if (!config.adminApiToken || authHeader !== `Bearer ${config.adminApiToken}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { jobName } = await request.json()

  if (!jobName) {
    return NextResponse.json({ error: 'jobName is required' }, { status: 400 })
  }

  logger.info('Manual job trigger requested', { jobName })

  const result = await runJobManually(jobName)

  if (result.success) {
    return NextResponse.json({ success: true, message: `Job ${jobName} completed` })
  } else {
    return NextResponse.json({ success: false, error: result.error }, { status: 400 })
  }
}
