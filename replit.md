# Admin Dashboard - Project Documentation

## Overview

Full-stack TypeScript admin dashboard built with Next.js 14 (App Router), Prisma ORM, PostgreSQL, and Redis. This is a scaffold project with the core structure in place, ready for feature development.

## Current State

- Scaffold complete with folder structure and dependencies installed
- Database schema defined and migrated
- Redis caching utilities ready (requires REDIS_URL env var)
- Shopify connector structure in place
- Admin dashboard UI skeleton with Tailwind CSS
- Health check API endpoint functional

## Architecture

### Folder Structure
- `/app` - Next.js App Router (pages, layouts, API routes)
- `/lib` - Database client, Redis client, utilities
- `/core` - Canonical models and business services
- `/connectors` - External service adapters (Shopify)
- `/prisma` - Database schema and seed scripts

### Key Files
- `lib/db.ts` - Prisma client singleton
- `lib/redis.ts` - Redis client with caching helpers and distributed locks
- `lib/config.ts` - Environment variable validation and config loader
- `core/models/index.ts` - TypeScript interfaces for Location, Item, InventoryEvent, Hold, Transfer, User
- `core/services/inventoryService.ts` - Create, update, transfer, sell, return items with ledger
- `core/services/holdService.ts` - Reserve items with TTL, release holds, cleanup expired
- `core/services/reconcileService.ts` - Compare internal vs external inventory
- `connectors/base/index.ts` - Base connector interface (Connector, BaseConnector)
- `connectors/shopify/index.ts` - Shopify connector implementing base interface
- `connectors/csv/index.ts` - CSV connector for importing items/locations from files

## Development Commands

```bash
npm run dev          # Start dev server (port 5000)
npm run db:migrate   # Run database migrations
npm run db:seed      # Seed sample data
npm run db:generate  # Regenerate Prisma client
npm run test:services # Run service tests
```

## Environment Variables

See `.env.example` for all available variables. Config is validated at startup via `lib/config.ts`.

### Required
- DATABASE_URL - PostgreSQL connection (auto-configured)

### Optional
- REDIS_URL - Redis connection for caching
- APP_URL - Application URL
- SESSION_SECRET - Session encryption secret
- SHOPIFY_API_KEY - Shopify API key
- SHOPIFY_API_SECRET - Shopify API secret
- SHOPIFY_SCOPES - Shopify OAuth scopes
- SHOPIFY_WEBHOOK_SECRET - Shopify webhook verification secret
- HOLD_POLICY - Inventory hold policy (FIRST_ACTION_WINS or IN_STORE_WINS)

## User Preferences

(None recorded yet)

## Recent Changes

- 2026-02-05: Connectors Settings and API Keys
  - Connector settings page at /dashboard/settings/connectors with status, last sync, and error display
  - Shopify connector fully implemented with sync actions (locations, items, full)
  - ConnectorSync model tracks sync status, last sync time, and results per org
  - API key management at /dashboard/settings/api-keys for ADMIN users
  - ApiKey model with hashed keys, scoped permissions, and expiration support
  - Public REST API v1 with read-only endpoints: /api/v1/items, /api/v1/locations, /api/v1/inventory
  - API authentication via Bearer token with permission checking
  - Enhanced health check at /api/health with latency metrics and structured logging
  - Navigation updated with Settings link for ADMIN/MANAGER roles

- 2026-02-05: Executive Analytics Dashboards
  - New executive dashboard at /dashboard/reports/executive with comprehensive metrics
  - Filterable by date range, location, and category
  - Sell-through rate by location and category with visual indicators
  - Average days-to-sell by category with min/max ranges
  - Estimated margin analysis (price - cost/payout) with consignment split calculations
  - Shrink indicators: inventory adjustments, missing transfers (>7 days), unusual refunds
  - Double-sell prevention counter with saved revenue estimate
  - CSV export endpoint at /api/analytics/export with all metrics
  - Summary cards showing total items, sold, revenue, margin, sell-through, and avg days

- 2026-02-05: Workflow UIs for intake, transfers, and returns
  - Intake form enhanced with payout terms (consignment split, payout method, consignor info)
  - PayoutType enum added: CONSIGNMENT, BUY_OUTRIGHT, TRADE_IN
  - Returns page at /dashboard/returns with return reasons and outcome selection
  - Return outcomes: RESTOCKED (back in stock), DAMAGED, REFURBISH (backroom)
  - Full audit trail for returns with reason, outcome, and processor info
  - Transfers enhanced with chain-of-custody detail view at /dashboard/transfers/[id]
  - Custody timeline shows TRANSFERRED_OUT and TRANSFERRED_IN events with timestamps
  - Navigation updated to include Returns link for ADMIN/MANAGER/CASHIER roles

- 2026-02-05: Enhanced hold system with policies and manager override
  - Hold model extended with channel (ONLINE/IN_STORE/PHONE), source, and userId fields
  - Configurable hold policies: FIRST_ACTION_WINS (default), IN_STORE_WINS
  - IN_STORE_WINS allows in-store sales to override online/phone holds
  - Manager override with required reason, fully audited in inventory event ledger
  - checkSellPermission() in holdService validates against active holds and policy
  - inventoryService.markSold() enforces policy before allowing sale of reserved items
  - Holds UI shows channel badge, policy indicator, and override button with modal
  - Override actions recorded with overrideType, overrideReason, overriddenBy in metadata
  - Default hold TTL: 15 minutes

- 2026-02-05: Reconciliation system with drift reports
  - Added DriftReport and DriftItem models to store reconciliation results
  - Created reconcileService methods: createDriftReport, getDriftReports, approveDriftFix
  - Drift Report UI at /dashboard/reports/drift with mismatch list and approve/reject buttons
  - Manual reconciliation trigger via POST /api/reconcile
  - Nightly cron job saves drift reports when discrepancies found
  - Fixes applied as ledger events (ADJUSTED type) with idempotencyKey
  - MANAGER/ADMIN can approve, reject, or ignore drift items

- 2026-02-04: Step 2 - Inventory ledger + idempotency + webhook dedupe
  - InventoryEvent has unique idempotencyKey field for deduplication
  - lib/idempotency.ts provides checkIdempotency, withIdempotency helpers
  - inventoryService methods (markSold, transferItem, adjustItem) check idempotency
  - holdService.reserveItem checks idempotency before processing
  - WebhookEvent uses composite unique key (eventId, orgId) for org-scoped dedupe
  - All webhook handlers pass orgId for deduplication
  - Webhook-created inventory events include deterministic idempotencyKey
  - Write operations are safe to retry without duplicating events

- 2026-02-04: Step 1 - Multi-tenant org model + RBAC
  - Added Org (tenant) table with slug unique identifier
  - Users, Locations, WebhookEvents belong to an org
  - Expanded UserRole enum: ADMIN, MANAGER, INTAKE, CASHIER, AUDITOR, STAFF
  - Session and auth include orgId for tenant scoping
  - Dashboard layout protected with auth redirect to /login
  - Role-based navigation filtering (Intake, Holds, Reports restricted)
  - Seed creates 1 org, 3 locations, 10 items, 2 users with passwords
  - Login credentials: admin@example.com/admin123, manager@example.com/manager123

- 2026-02-04: Added auth, rate limiting, jobs, and logging
  - Session-based authentication with iron-session
  - Login page at /login with bcrypt password hashing
  - User model extended with passwordHash and name fields
  - Webhook replay protection via Redis (24-hour deduplication)
  - Rate limiting for webhooks (100 req/min)
  - Background job runner with node-cron for nightly sync, reconcile, hold cleanup
  - Proper error logging with logger utility (debug/info/warn/error levels)
  - Jobs API endpoint for manual triggers at /api/jobs
  - Updated README with deployment steps and Shopify webhook setup

- 2026-02-04: Added reporting pages and audit log
  - Reports page at /dashboard/reports with sell-through by location/category
  - Days-to-sell average by category metric
  - Cancellation risk counter (double-sell prevented events)
  - Audit Log page at /dashboard/reports/audit with filters for type, source, location
  - Paginated event list with links to items

- 2026-02-04: Added connector interface and CSV fallback
  - Created /connectors/base/index.ts with Connector interface
  - Interface includes: supportsWebhooks, pullLocations, pullItemsOrCatalog, pullOrders, pushInventoryAdjustment, reconcile
  - Refactored ShopifyConnector class to implement BaseConnector
  - Added CSVConnector stub for importing items/locations from CSV files
  - CSV connector supports loading data via loadLocationsFromCSV() and loadItemsFromCSV()

- 2026-02-04: Added resale-specific fields and flows
  - Item model extended: conditionGrade, authenticationNotes, photos (JSON array), subStatus (BACKROOM/FLOOR)
  - Intake page at /dashboard/intake for creating one-of-one items with all resale fields
  - Print label page at /dashboard/items/[id]/print with QR code containing itemId + location
  - Item detail page shows photos, condition grade, authentication notes, sub-location
  - Core models updated to maintain resale fields independent of Shopify

- 2026-02-04: Added Shopify webhook endpoints with idempotency
  - POST /api/webhooks/shopify/orders/create - marks items SOLD based on variant IDs
  - POST /api/webhooks/shopify/inventory_levels/update - updates item status/location
  - Webhook signature verification using HMAC-SHA256
  - Idempotency via WebhookEvent table tracking processed webhook IDs
  - All handlers write InventoryEvent ledger rows with metadata

- 2026-02-04: Implemented Shopify connector with sync endpoints
  - Webhook signature verification using HMAC-SHA256
  - Pull and sync Shopify locations to Location table
  - Pull and sync products/variants (one-of-one items with inventory=1) to Item table
  - Maps externalSystem='shopify' and externalId for locations
  - Maps externalProductId/externalVariantId for items
  - POST /api/shopify/sync/locations - sync Shopify locations
  - POST /api/shopify/sync/products - sync one-of-one items
  - Admin token auth via Authorization: Bearer <ADMIN_API_TOKEN> header

- 2026-02-04: Built admin dashboard UI with role-based access
  - Overview page with stats (items, locations, holds, in-transit)
  - Locations page with list, create, edit (admin/manager only)
  - Items page with filters (location, status, category, size)
  - Item detail page with photo placeholder, status, location, event history
  - Transfers page with create transfer and mark received
  - Holds page with list active holds and release (admin/manager only)
  - Role-based access scaffold in lib/auth.ts with permission helpers
  - Server actions enforce role permissions for sensitive operations

- 2026-02-04: Added Redis-based distributed locks for concurrent operations
  - Lock key pattern: item:{id}:lock with short TTL
  - Reserve flow: acquire lock -> check IN_STOCK -> create Hold -> set RESERVED -> release lock
  - Sell flow: acquire lock -> check hold policy -> set SOLD -> release lock
  - HOLD_POLICY config: FIRST_ACTION_WINS (default) or IN_STORE_WINS
  - Manager override option bypasses hold policy restrictions

- 2026-02-04: Implemented core services with transactional event logging
  - inventoryService: createItem, updateItem, markSold, markReturned, transferItem, receiveTransfer, adjustItem, setLocation
  - holdService: reserveItem, releaseHold, isHeld, getActiveHold, cleanupExpiredHolds
  - reconcileService: getInternalInventorySummary, reconcileWithExternal, validateItemHistory
  - Test script (npm run test:services) exercises all operations

- 2026-02-04: Added multi-location resale inventory schema
  - Location, Item, InventoryEvent, Hold, Transfer, User models
  - Item status: IN_STOCK, RESERVED, SOLD, IN_TRANSIT, DAMAGED, RETURNED
  - Event types: CREATED, UPDATED, RESERVED, RELEASED, SOLD, RETURNED, TRANSFERRED_OUT, TRANSFERRED_IN, ADJUSTED
  - Seed script creates 3 demo locations and 10 demo items

- 2026-02-03: Added config loader with env validation
  - Created .env.example with all environment variables
  - Added lib/config.ts for startup validation
  - Prints friendly error messages for missing required vars

- 2026-02-03: Initial scaffold created
  - Set up Next.js 14 with App Router
  - Configured Prisma with PostgreSQL
  - Added Redis client with caching utilities
  - Created admin dashboard UI skeleton
  - Scaffolded Shopify connector
  - Added health check API endpoint
