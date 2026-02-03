# Admin Dashboard

Full-stack TypeScript application built with Next.js (App Router), Prisma, PostgreSQL, and Redis.

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Caching**: Redis (ioredis)
- **Styling**: Tailwind CSS
- **Runtime**: Node.js 20

## Project Structure

```
├── app/                    # Next.js App Router
│   ├── api/               # API route handlers
│   │   └── health/        # Health check endpoint
│   └── dashboard/         # Admin dashboard UI
├── lib/                   # Shared utilities
│   ├── db.ts             # Prisma client
│   ├── redis.ts          # Redis client & utilities
│   └── utils.ts          # General utilities
├── core/                  # Core business logic
│   ├── models/           # Canonical data models
│   └── services/         # Business services
├── connectors/           # External service adapters
│   └── shopify/          # Shopify integration
└── prisma/               # Database schema & migrations
    ├── schema.prisma     # Prisma schema
    └── seed.ts           # Database seed script
```

## Setup

### Prerequisites

- Node.js 20+
- PostgreSQL database (provided by Replit)
- Redis (optional, for caching/locks)

### Environment Variables

Required:
- `DATABASE_URL` - PostgreSQL connection string (auto-configured)

Optional:
- `REDIS_URL` - Redis connection string
- `SHOPIFY_SHOP_DOMAIN` - Shopify store domain
- `SHOPIFY_ACCESS_TOKEN` - Shopify API access token
- `SHOPIFY_API_VERSION` - Shopify API version (default: 2024-01)

### Installation

```bash
# Install dependencies
npm install

# Generate Prisma client
npm run db:generate

# Run database migrations
npm run db:migrate

# Seed the database (optional)
npm run db:seed
```

### Development

```bash
# Start development server
npm run dev
```

The app will be available at `http://localhost:5000`

### Database Commands

```bash
# Generate Prisma client
npm run db:generate

# Create and apply migrations
npm run db:migrate

# Push schema changes (without migration)
npm run db:push

# Seed the database
npm run db:seed

# Open Prisma Studio
npm run db:studio
```

### Production

```bash
# Build the application
npm run build

# Start production server
npm start
```

## API Endpoints

- `GET /api/health` - Health check endpoint (returns database and Redis status)

## Features (Scaffold)

- [x] Next.js App Router setup
- [x] Prisma + PostgreSQL integration
- [x] Redis caching utilities
- [x] Admin dashboard UI skeleton
- [x] Shopify connector scaffold
- [x] Core models and services structure
- [x] Health check API endpoint
