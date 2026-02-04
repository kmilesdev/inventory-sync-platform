# Multi-Location Resale Inventory Admin

A full-stack TypeScript admin dashboard for multi-location resale inventory management. Built with Next.js 14 (App Router), Prisma + PostgreSQL, and Redis.

## Features

- **Multi-Location Inventory**: Track individual one-of-one items across multiple locations
- **Event-Sourced Ledger**: Complete audit trail of all inventory changes
- **Distributed Locking**: Redis-based locks for concurrent operations
- **Hold Policy Enforcement**: FIRST_ACTION_WINS or IN_STORE_WINS policies
- **Shopify Integration**: Sync locations, products, and handle webhooks
- **CSV Import**: Fallback connector for importing items from CSV files
- **Reporting**: Sell-through analysis, days-to-sell metrics, cancellation risk tracking
- **Background Jobs**: Nightly sync, reconciliation, and hold cleanup

## Quick Start

### 1. Environment Setup

Copy `.env.example` to `.env` and configure:

```bash
# Required
DATABASE_URL=postgresql://...  # Auto-configured on Replit

# Optional - Enable Redis features
REDIS_URL=redis://...

# Optional - Session security
SESSION_SECRET=your-secret-key-at-least-32-characters

# Optional - Admin API token for protected endpoints
ADMIN_API_TOKEN=your-admin-token

# Shopify Integration (optional)
SHOPIFY_SHOP_DOMAIN=your-store.myshopify.com
SHOPIFY_ACCESS_TOKEN=shpat_xxxxx
SHOPIFY_API_VERSION=2024-01
SHOPIFY_WEBHOOK_SECRET=your-webhook-secret
```

### 2. Database Setup

```bash
npm run db:migrate   # Run migrations
npm run db:generate  # Generate Prisma client
npm run db:seed      # Seed demo data
```

### 3. Start Development Server

```bash
npm run dev          # Starts on port 5000
```

## Deployment

### Replit Deployment

1. Click the **Deploy** button in your Replit project
2. Choose **Autoscale** deployment type
3. The app will be available at your `.replit.app` domain

### Environment Variables for Production

Set these in your Replit Secrets or deployment configuration:

- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_URL` - Redis connection string (recommended for production)
- `SESSION_SECRET` - Strong random string for session encryption
- `ADMIN_API_TOKEN` - Token for accessing admin API endpoints

## Shopify Webhook Setup

### 1. Register Webhooks

After deploying, register webhooks in your Shopify admin or via the Shopify API:

```bash
# Using Shopify CLI or API, register these webhook topics:
# 1. orders/create -> https://your-domain.replit.app/api/webhooks/shopify/orders/create
# 2. inventory_levels/update -> https://your-domain.replit.app/api/webhooks/shopify/inventory_levels/update
```

### 2. Via Shopify Admin

1. Go to **Settings > Notifications** in your Shopify admin
2. Scroll to **Webhooks** section
3. Click **Create webhook** for each:
   - **Event**: Order creation
   - **URL**: `https://your-domain/api/webhooks/shopify/orders/create`
   - **Format**: JSON
   
   - **Event**: Inventory level update
   - **URL**: `https://your-domain/api/webhooks/shopify/inventory_levels/update`
   - **Format**: JSON

4. Copy the **Webhook signing secret** and set it as `SHOPIFY_WEBHOOK_SECRET`

### 3. Sync Initial Data

After configuring Shopify credentials, sync your data:

```bash
# Sync locations
curl -X POST https://your-domain/api/shopify/sync/locations \
  -H "Authorization: Bearer YOUR_ADMIN_API_TOKEN"

# Sync products (one-of-one items with inventory=1)
curl -X POST https://your-domain/api/shopify/sync/products \
  -H "Authorization: Bearer YOUR_ADMIN_API_TOKEN"
```

## API Endpoints

### Protected Admin Endpoints

All require `Authorization: Bearer <ADMIN_API_TOKEN>` header:

- `POST /api/shopify/sync/locations` - Sync Shopify locations
- `POST /api/shopify/sync/products` - Sync Shopify products
- `GET /api/jobs` - List available background jobs
- `POST /api/jobs` - Trigger a job manually

### Webhook Endpoints

- `POST /api/webhooks/shopify/orders/create` - Handle order creation
- `POST /api/webhooks/shopify/inventory_levels/update` - Handle inventory updates

## Background Jobs

Jobs run automatically on schedule:

| Job | Schedule | Description |
|-----|----------|-------------|
| nightly-sync | 2:00 AM daily | Sync Shopify locations and products |
| nightly-reconcile | 3:00 AM daily | Compare local vs Shopify inventory |
| cleanup-expired-holds | Every 15 min | Release expired item holds |
| cleanup-old-webhook-events | Sunday 4:00 AM | Delete old webhook event records |

Trigger jobs manually via API:

```bash
curl -X POST https://your-domain/api/jobs \
  -H "Authorization: Bearer YOUR_ADMIN_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"jobName": "nightly-sync"}'
```

## Security Features

- **Session-based authentication** with iron-session
- **HMAC signature verification** for Shopify webhooks
- **Webhook replay protection** via Redis (24-hour deduplication)
- **Rate limiting** on webhook endpoints (100 req/min)
- **Admin token authentication** for sync and job APIs

## CSV Import

For stores without Shopify, use the CSV connector:

```typescript
import { csvConnector } from '@/connectors/csv'

// Load from CSV content
csvConnector.loadLocationsFromCSV(locationsCsv)
csvConnector.loadItemsFromCSV(itemsCsv)

// Sync to database
await csvConnector.pullLocations()
await csvConnector.pullItemsOrCatalog({ defaultLocationId: 'loc123' })
```

CSV format for locations:
```csv
external_id,name,address,city,country
LOC001,Main Warehouse,123 Main St,New York,USA
```

CSV format for items:
```csv
external_id,sku,title,category,size,condition,price,cost,location_external_id
ITEM001,NIKE-AJ1-10,Nike Air Jordan 1,Sneakers,10,New,250.00,150.00,LOC001
```

## Development Commands

```bash
npm run dev          # Start dev server (port 5000)
npm run build        # Build for production
npm run db:migrate   # Run database migrations
npm run db:seed      # Seed sample data
npm run db:generate  # Regenerate Prisma client
npm run test:services # Run service tests
```

## Project Structure

```
/app                  # Next.js App Router
  /dashboard          # Dashboard pages
  /login              # Authentication
  /api                # API routes
/lib                  # Utilities
  /auth.ts            # Authentication helpers
  /session.ts         # Session management
  /logger.ts          # Logging utility
  /rate-limit.ts      # Rate limiting
  /jobs.ts            # Background job runner
  /redis.ts           # Redis client
/core                 # Business logic
  /services           # Domain services
  /models             # TypeScript interfaces
/connectors           # External integrations
  /base               # Connector interface
  /shopify            # Shopify connector
  /csv                # CSV import connector
/prisma               # Database schema
```

## License

MIT
