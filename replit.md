# Admin Dashboard - Project Documentation

## Overview

This project is a full-stack TypeScript admin dashboard designed for managing resale inventory. It's built with Next.js 14 (App Router), Prisma ORM, PostgreSQL, and Redis, serving as a robust scaffold for feature development. The primary purpose is to provide a comprehensive system for tracking items across multiple locations, managing inventory events, integrating with external sales channels like Shopify, and offering advanced features for pricing, analytics, and security.

Key capabilities include:
- Multi-location inventory management with detailed item tracking.
- Transactional event logging for all inventory changes.
- Integration with e-commerce platforms (e.g., Shopify) for inventory synchronization and order processing.
- Advanced features like AI pricing intelligence, marketplace syndication, mobile intake, and tamper-evident audit logs.
- Robust security features including multi-tenancy (organizations), role-based access control (RBAC), SSO, and API key management.
- Comprehensive executive analytics and reporting for business insights.
- Workflow UIs for intake, transfers, returns, and holds with configurable policies.

The project aims to empower businesses with tools for efficient inventory operations, informed decision-making, and seamless multi-channel sales, ultimately driving profitability and reducing operational overhead in the resale market.

## User Preferences

(None recorded yet)

## System Architecture

The system is built on Next.js 14 using the App Router for UI and API routes. Data persistence is handled by PostgreSQL via Prisma ORM, with Redis providing caching, webhook deduplication, and distributed locking for concurrent operations.

**Core Architectural Patterns & Design Decisions:**
- **Multi-tenancy (Organizations):** The system supports multiple organizations (tenants), with all data (users, locations, items, events) scoped to a specific organization.
- **Role-Based Access Control (RBAC):** Granular permissions are enforced based on user roles (e.g., ADMIN, MANAGER, INTAKE, CASHIER, AUDITOR, STAFF), affecting both UI navigation and server-side operations.
- **Transactional Event Logging:** All inventory modifications are recorded as immutable `InventoryEvent` entries in a ledger, ensuring a complete audit trail. Events utilize idempotency keys to prevent duplicate processing.
- **Modular Connectors:** A standardized `Connector` interface allows for integration with various external services (e.g., Shopify, eBay, StockX, GOAT, CSV), promoting extensibility.
- **Caching & Distributed Locks:** Redis is extensively used for caching, webhook deduplication, and implementing distributed locks for critical inventory operations (e.g., reserving, selling items) to prevent race conditions.
- **Configurable Hold Policies:** The system supports different inventory hold policies (e.g., `FIRST_ACTION_WINS`, `IN_STORE_WINS`) to dictate how item reservations interact with sales.
- **Tamper-Evident Audit Logs:** Audit events are hash-chained, ensuring the integrity and immutability of critical system actions.
- **Feature Flag System:** Premium modules can be enabled or disabled per organization via a feature flag system.

**UI/UX Decisions:**
- **Admin Dashboard UI:** A comprehensive admin dashboard built with Tailwind CSS provides a user-friendly interface for managing all aspects of the inventory.
- **Role-Based Navigation:** Navigation elements are dynamically filtered based on the user's role, presenting only relevant options.
- **Mobile-Optimized Workflows:** Specific UIs, like the mobile intake mode and scanning interfaces, are optimized for mobile use cases.
- **Reporting & Analytics:** Dedicated dashboards provide executive-level analytics with filterable metrics, visual indicators, and export capabilities.

**Technical Implementations:**
- **Next.js App Router:** Utilized for routing, server components, and API endpoints.
- **Prisma ORM:** Manages database interactions and schema migrations for PostgreSQL.
- **Redis Client:** Integrated with caching helpers and distributed lock utilities.
- **Session-Based Authentication:** Uses `iron-session` for secure user sessions with bcrypt for password hashing.
- **Background Jobs:** `node-cron` is used for scheduling periodic tasks like nightly synchronizations, reconciliation, and hold cleanup.
- **API Key Management:** A system for generating and managing API keys with scoped permissions and expiration.
- **Error Logging:** A centralized logger utility provides structured logging for different severity levels.

**Feature Specifications:**
- **Multi-Location Inventory:** `Location` and `Item` models support tracking inventory across various physical locations.
- **Inventory Lifecycle:** Items progress through statuses like `IN_STOCK`, `RESERVED`, `SOLD`, `IN_TRANSIT`, `DAMAGED`, `RETURNED`.
- **Intake & Transfers:** Dedicated workflows for item intake (including resale-specific fields) and transfers between locations with chain-of-custody tracking.
- **Returns Management:** UI for processing returns with reasons and outcome selection (e.g., `RESTOCKED`, `DAMAGED`, `REFURBISH`).
- **Holds Management:** System to reserve items with configurable policies and manager override capabilities.
- **Reconciliation System:** Compares internal inventory with external systems, generating drift reports and providing tools to approve/reject fixes.
- **AI Pricing Intelligence (Premium):** Provides statistical pricing suggestions, comparable sales analysis, and bulk repricing tools with manager approval workflows.
- **Marketplace Syndication (Premium):** Manages item listings across multiple sales channels (Shopify, eBay, StockX, GOAT) with "one-sale" logic and reconciliation jobs.
- **Advanced Security & Enterprise Readiness (Premium):** Includes SSO scaffolding, granular permission editor, IP allowlisting, and data export tools.
- **Public REST API v1:** Provides read-only access to items, locations, and inventory data via authenticated endpoints.

## External Dependencies

- **PostgreSQL:** Primary database for persistent storage, managed via Prisma ORM.
- **Redis:** Used for caching, session management, webhook deduplication, and distributed locks.
- **Shopify:** Integrated via a dedicated connector for syncing locations, products/variants, and processing webhooks (orders, inventory updates).
- **eBay, StockX, GOAT:** Connector scaffolds are in place, indicating future integration points for marketplace syndication.
- **node-cron:** For scheduling background jobs.
- **iron-session:** For session-based authentication.
- **bcrypt:** For password hashing.