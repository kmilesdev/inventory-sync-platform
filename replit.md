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
- `lib/redis.ts` - Redis client with caching helpers
- `core/models/index.ts` - TypeScript interfaces for Product, Order, Customer
- `connectors/shopify/index.ts` - Shopify API adapter scaffold

## Development Commands

```bash
npm run dev          # Start dev server (port 5000)
npm run db:migrate   # Run database migrations
npm run db:seed      # Seed sample data
npm run db:generate  # Regenerate Prisma client
```

## Environment Variables

### Required (Auto-configured)
- DATABASE_URL - PostgreSQL connection

### Optional
- REDIS_URL - Redis connection for caching
- SHOPIFY_SHOP_DOMAIN - Shopify store domain
- SHOPIFY_ACCESS_TOKEN - Shopify API token

## User Preferences

(None recorded yet)

## Recent Changes

- 2026-02-03: Initial scaffold created
  - Set up Next.js 14 with App Router
  - Configured Prisma with PostgreSQL
  - Added Redis client with caching utilities
  - Created admin dashboard UI skeleton
  - Scaffolded Shopify connector
  - Added health check API endpoint
