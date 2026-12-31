# 06 — Ports, Docker & Startup Guide

## Local Service Ports

All ports are defined in `.env.example` and `infra/compose/docker-compose.yml` (chosen to avoid conflicts with default host services):

| Service | Port | URL / Connection |
|---|---|---|
| **Web & Customer (`apps/web`, Vite)** | `5173` | `http://localhost:5173` (`www.utkarshfinance.net`) |
| **Staff Portal (`apps/staff`, Vite)** | `5174` | `http://localhost:5174` (`staff.utkarshfinance.net`) |
| **Admin Portal (`apps/admin`, Vite)** | `5175` | `http://localhost:5175` (`admin.utkarshfinance.net`) |
| **API Server (`apps/api`, Express)** | `4000` | `http://localhost:4000/api/v1` |
| **Live OpenAPI JSON** | `4000` | `http://localhost:4000/api/v1/openapi.json` |
| **API Health (live / ready)** | `4000` | `http://localhost:4000/api/v1/health/live` & `/health/ready` |
| **PostgreSQL 16 (Docker)** | `55432` | `postgresql://utkarsh:utkarsh_dev_pw@localhost:55432/utkarsh_finance` |
| **Redis 7 (Docker)** | `56379` | `redis://localhost:56379` |
| **Mailpit SMTP (Docker)** | `11025` | `localhost:11025` (sandbox outbound email) |
| **Mailpit Web UI (Docker)** | `18025` | `http://localhost:18025` |

## Step-by-Step Startup

```bash
# 1. Start Docker infrastructure (PostgreSQL 16, Redis 7, Mailpit)
corepack pnpm infra:up

# 2. Install dependencies & create local .env (first time only)
corepack pnpm install
cp .env.example .env

# 3. Run database migrations & optional synthetic seed (40 leads, 4 staff)
corepack pnpm db:migrate
corepack pnpm db:seed

# 4. Bootstrap initial Super Admin (explicit env creds; never hardcoded defaults)
BOOTSTRAP_ADMIN_EMAIL=admin@utkarshfinance.test \
BOOTSTRAP_ADMIN_PASSWORD='StrongPassword!2026' \
corepack pnpm bootstrap:admin

# 5. Start Web (5173), API (4000), and Outbox Worker together
corepack pnpm dev
```

### Start Individual Services

```bash
corepack pnpm dev:web       # Web & Customer Portal only (5173)
corepack pnpm dev:staff     # Staff Portal only (5174)
corepack pnpm dev:admin     # Admin Portal only (5175)
corepack pnpm dev:api       # API only (4000)
corepack pnpm dev:worker    # Outbox worker only
corepack pnpm dev:services  # All services via turbo --parallel
corepack pnpm infra:down    # Stop Docker Compose containers
```

### Database Tools

```bash
corepack pnpm db:generate   # Generate Prisma client
corepack pnpm db:migrate    # Apply SQL migrations
corepack pnpm db:seed       # Load synthetic dev data (40 leads, 4 staff)
corepack pnpm db:studio     # Open Prisma Studio
```

## Verification & Quality Commands

```bash
corepack pnpm build            # Build all 10 workspace packages
corepack pnpm typecheck        # Strict TypeScript check across monorepo
corepack pnpm lint             # Oxlint static analysis (apps + packages)
corepack pnpm test:unit        # Fast unit tests (contracts, domain, integrations, web)
corepack pnpm test:integration # Integration tests (api + worker; requires DB/Redis)
corepack pnpm test             # All workspace tests via Turborepo
corepack pnpm test:e2e         # Playwright desktop + mobile E2E tests
./scripts/maintenance/backup-restore-drill.sh  # Postgres dump/restore reconciliation drill
```

## Compliance & Safety Feature Flags (`.env`)

Keep all restricted flags `false` until legal/lender sign-off and verified production credentials:

```env
FEATURE_SENSITIVE_DOCUMENTS=false
FEATURE_LENDER_HANDOFF=false
FEATURE_CUSTOMER_PAYMENT_COLLECTION=false
FEATURE_REAL_SMS=false
FEATURE_REAL_EMAIL=false
FEATURE_SSE_STREAM=true
```
