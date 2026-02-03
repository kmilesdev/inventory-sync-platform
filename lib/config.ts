type EnvVarConfig = {
  name: string
  required: boolean
  default?: string
}

const envVars: EnvVarConfig[] = [
  { name: 'DATABASE_URL', required: true },
  { name: 'REDIS_URL', required: false },
  { name: 'APP_URL', required: false },
  { name: 'SESSION_SECRET', required: false },
  { name: 'SHOPIFY_API_KEY', required: false },
  { name: 'SHOPIFY_API_SECRET', required: false },
  { name: 'SHOPIFY_SCOPES', required: false, default: 'read_products,read_inventory,read_locations,read_orders,write_inventory,write_products' },
  { name: 'SHOPIFY_WEBHOOK_SECRET', required: false },
]

function validateEnv(): { valid: boolean; missing: string[]; warnings: string[] } {
  const missing: string[] = []
  const warnings: string[] = []

  for (const envVar of envVars) {
    const value = process.env[envVar.name]

    if (!value && envVar.required) {
      missing.push(envVar.name)
    } else if (!value && !envVar.default) {
      warnings.push(envVar.name)
    }
  }

  return {
    valid: missing.length === 0,
    missing,
    warnings,
  }
}

function printConfigError(missing: string[]): void {
  console.error('\n╔════════════════════════════════════════════════════════════╗')
  console.error('║                  CONFIGURATION ERROR                        ║')
  console.error('╠════════════════════════════════════════════════════════════╣')
  console.error('║ The following required environment variables are missing:  ║')
  console.error('╠════════════════════════════════════════════════════════════╣')

  for (const name of missing) {
    console.error(`║  - ${name.padEnd(54)} ║`)
  }

  console.error('╠════════════════════════════════════════════════════════════╣')
  console.error('║ Please set these variables in your environment or .env     ║')
  console.error('║ file. See .env.example for reference.                      ║')
  console.error('╚════════════════════════════════════════════════════════════╝\n')
}

function printConfigWarnings(warnings: string[]): void {
  if (warnings.length === 0) return

  console.warn('\n⚠️  Optional environment variables not set:')
  for (const name of warnings) {
    console.warn(`   - ${name}`)
  }
  console.warn('   Some features may be disabled.\n')
}

export function loadConfig() {
  const { valid, missing, warnings } = validateEnv()

  if (!valid) {
    printConfigError(missing)
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`)
  }

  printConfigWarnings(warnings)

  return {
    database: {
      url: process.env.DATABASE_URL!,
    },
    redis: {
      url: process.env.REDIS_URL,
    },
    app: {
      url: process.env.APP_URL || 'http://localhost:5000',
      sessionSecret: process.env.SESSION_SECRET,
    },
    shopify: {
      apiKey: process.env.SHOPIFY_API_KEY,
      apiSecret: process.env.SHOPIFY_API_SECRET,
      scopes: process.env.SHOPIFY_SCOPES || 'read_products,read_inventory,read_locations,read_orders,write_inventory,write_products',
      webhookSecret: process.env.SHOPIFY_WEBHOOK_SECRET,
    },
  }
}

export type AppConfig = ReturnType<typeof loadConfig>

let cachedConfig: AppConfig | null = null

export function getConfig(): AppConfig {
  if (!cachedConfig) {
    cachedConfig = loadConfig()
  }
  return cachedConfig
}
