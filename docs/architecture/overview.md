# Architecture overview

## Current development foundation

- `apps/web`: React + TypeScript single-page application (Vite dev server on port 5173).
- `apps/api`: NestJS + TypeScript REST API (port 3010, `/api/v1` prefix).
- PostgreSQL: local Docker Compose service; Prisma ORM manages schema and migrations.
- API and web remain separate deployable applications. They communicate over HTTP and should not connect directly to the database.

## Initial PostgreSQL boundaries

- `identity`: local user profiles and ownership/assignment relations.
- `crm`: schools/organizations, contacts, and sales opportunities.
- `delivery`: projects, tasks, statuses, and assignments.

These are PostgreSQL namespaces in one database, not separate databases. Keep application authorization in the API and add audit history, authentication, and file-storage integrations before production use.

## First local vertical slice

The API exposes `GET /api/v1/health`, which checks connectivity to PostgreSQL. Next implementation slices should be authentication/authorization, organization/contact management, project/task workflows, and then the dashboard UI backed by those API endpoints.
