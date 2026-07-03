# Supabase Setup

Use `packages/database/prisma/schema.supabase.prisma` for Supabase/PostgreSQL deployments. It stores all LAMAR tables in the PostgreSQL schema named `lamar`.

## Supabase Database URL

Set `DATABASE_URL` to a Supabase PostgreSQL connection string that targets the `lamar` schema:

```env
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?schema=lamar&sslmode=require"
```

Use the Supabase session pooler or direct database URL for Prisma schema pushes. Keep this value out of git.

## Initialize Supabase Schema

```bash
pnpm prisma:supabase:generate
pnpm prisma:supabase:push
```

`prisma:supabase:push` creates/updates the `lamar` schema tables from the Supabase Prisma schema.

## Build For Supabase

```bash
pnpm build:supabase
```

This generates Prisma Client from the Supabase schema before building the Next.js app. For local SQLite work, run `pnpm prisma:generate` again to restore the local SQLite-generated Prisma Client.
