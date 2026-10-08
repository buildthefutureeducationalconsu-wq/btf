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

## Google Calendar event sync

Connect can push event creates, edits, and cancellations to one Google Calendar. Create an OAuth client of type **Web application** in Google Cloud, enable the Google Calendar API, and register the value of `GOOGLE_REDIRECT_URI` as an authorized redirect URI. Copy `apps/api/.env.example` to `apps/api/.env`, then set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and a long random `GOOGLE_TOKEN_ENCRYPTION_KEY`. For a shared BTF calendar, set `GOOGLE_CALENDAR_ID` to its Calendar ID before connecting, or enter it in the Events page after connecting. Connect requests access only to events on calendars owned by the authorizing Google account; use the account that owns the BTF calendar, then share that calendar with the team.

The local callback URL is `http://localhost:3010/api/v1/connect/google-calendar/callback`. Add your deployed HTTPS callback URL to the OAuth client before using this integration in production. Apply the database migration with `npm run db:deploy` (or use the local migration workflow), restart the API, then connect Google Calendar from **Connect → Events**. New and edited events sync automatically; use **Sync events** to send existing events after connecting or changing the calendar ID. Connect stores the refresh token encrypted in PostgreSQL; keep the encryption key stable and back it up securely. Google OAuth projects left in **Testing** expire test-user authorizations after seven days, so persistent use may require publishing the consent screen and completing Google's verification for the requested Calendar scope.

Auth
