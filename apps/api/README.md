# BTF Project Management API

NestJS + TypeScript API using PostgreSQL and Prisma ORM 7.

## Commands

Run these from the repository root:

- Start API: `npm run dev:api`
- Build API: `npm run build:api`
- Create a migration: `npm --prefix apps/api run db:migrate -- --name describe_change`
- Apply reviewed migrations: `npm run db:deploy`
- Open Prisma Studio: `npm run db:studio`

Start Docker Desktop and run `npm run db:up` before using database-backed API features. The API listens on port 3010; its health endpoint is `http://localhost:3010/api/v1/health`.

The database credentials are only for the local development container. Never use them in a hosted environment. Do not put real client or student data into this early development database.

## Database workflows

- Edit `prisma/schema.prisma` to change the data model.
- Use the migration command above to create and apply a local migration.
- Commit the generated migration files under `prisma/migrations`.
- Use `npm run db:deploy` only in a deployed environment after reviewing the migration.
- `npm run db:studio` opens Prisma Studio for local inspection.

## Current API

- `GET /api/v1/health` checks that the API can reach PostgreSQL.

Auth
