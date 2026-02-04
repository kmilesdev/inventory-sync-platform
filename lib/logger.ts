type LogLevel = 'debug' | 'info' | 'warn' | 'error'

interface LogEntry {
  level: LogLevel
  message: string
  timestamp: string
  context?: Record<string, unknown>
  error?: {
    name: string
    message: string
    stack?: string
  }
}

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
}

const MIN_LOG_LEVEL = process.env.LOG_LEVEL as LogLevel || 'info'

function shouldLog(level: LogLevel): boolean {
  return LOG_LEVELS[level] >= LOG_LEVELS[MIN_LOG_LEVEL]
}

function formatLogEntry(entry: LogEntry): string {
  const parts = [
    `[${entry.timestamp}]`,
    `[${entry.level.toUpperCase()}]`,
    entry.message,
  ]
  
  if (entry.context && Object.keys(entry.context).length > 0) {
    parts.push(JSON.stringify(entry.context))
  }
  
  if (entry.error) {
    parts.push(`\n  Error: ${entry.error.name}: ${entry.error.message}`)
    if (entry.error.stack) {
      parts.push(`\n  Stack: ${entry.error.stack}`)
    }
  }
  
  return parts.join(' ')
}

function createLogEntry(
  level: LogLevel,
  message: string,
  context?: Record<string, unknown>,
  error?: Error
): LogEntry {
  return {
    level,
    message,
    timestamp: new Date().toISOString(),
    context,
    error: error ? {
      name: error.name,
      message: error.message,
      stack: error.stack,
    } : undefined,
  }
}

export const logger = {
  debug(message: string, context?: Record<string, unknown>) {
    if (!shouldLog('debug')) return
    const entry = createLogEntry('debug', message, context)
    console.debug(formatLogEntry(entry))
  },

  info(message: string, context?: Record<string, unknown>) {
    if (!shouldLog('info')) return
    const entry = createLogEntry('info', message, context)
    console.info(formatLogEntry(entry))
  },

  warn(message: string, context?: Record<string, unknown>) {
    if (!shouldLog('warn')) return
    const entry = createLogEntry('warn', message, context)
    console.warn(formatLogEntry(entry))
  },

  error(message: string, error?: Error | unknown, context?: Record<string, unknown>) {
    if (!shouldLog('error')) return
    const err = error instanceof Error ? error : undefined
    const entry = createLogEntry('error', message, context, err)
    console.error(formatLogEntry(entry))
  },

  webhook(action: string, webhookId: string, result: 'success' | 'error', details?: Record<string, unknown>) {
    const context = { webhookId, result, ...details }
    if (result === 'error') {
      this.error(`Webhook ${action} failed`, undefined, context)
    } else {
      this.info(`Webhook ${action}`, context)
    }
  },

  sync(connector: string, action: string, result: Record<string, unknown>) {
    this.info(`Sync ${connector}:${action}`, result)
  },

  auth(action: string, userId?: string, success: boolean = true) {
    const level = success ? 'info' : 'warn'
    const context = userId ? { userId } : undefined
    this[level](`Auth ${action}`, context)
  },
}

export default logger
