# BTF Project Management System

Monorepo for the BTF Educational Consult internal project management platform.

## Repository layout

- `apps/web` — React, TypeScript, and Vite frontend.
- `apps/api` — NestJS API, Prisma schema/migrations, and PostgreSQL integration.
- `infra` — infrastructure as code and deployment configuration; AWS resources will be added after local development is stable.
- `docs/architecture` — architecture notes, decisions, and diagrams.
- `docker-compose.yml` — local PostgreSQL for development.

## Local development

Requirements: Node.js 22.18 or later in the 22.x line, npm, and Docker Desktop.

1. Start Docker Desktop.
2. From the repository root, start PostgreSQL: `npm run db:up`.
3. Copy `apps/api/.env.example` to `apps/api/.env` if it does not exist.
4. Install each app with `npm run install:api` and `npm run install:web`.
5. Start the API with `npm run dev:api` and the web app with `npm run dev:web` in separate terminals.
6. API health endpoint: `http://localhost:3010/api/v1/health`.

The local database credentials are only for development. Do not use real student or client data in this early environment, and never use the local credentials in AWS.

## Database changes

Edit `apps/api/prisma/schema.prisma`, then create and apply a migration from the repository root:

```powershell
npm --prefix apps/api run db:migrate -- --name describe_change
```

Commit migration SQL with the code. Use `npm run db:deploy` for reviewed migrations in a deployed environment.
