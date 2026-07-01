# LAMAR

LAMAR (Logic Assistant for Matching Application Responses) is a local-first web app for preparing human-reviewed job application answers and filling DOCX application forms.

The MVP starts with:

- a Next.js web app in `apps/web`
- reusable business logic in `packages/core`
- an AI provider interface with a mock provider in `packages/ai`
- DOCX placeholder helpers in `packages/document`
- a Python DOCX worker in `workers/docx` for smart field detection and filling
- Prisma + SQLite schema in `packages/database`

## Commands

```bash
pnpm install
pnpm prisma:db:create
pnpm prisma:deploy
pnpm dev
pnpm test
pnpm typecheck
pnpm prisma:generate
pnpm prisma:migrate
```

Copy `.env.example` to `.env` for local database and provider settings. The default AI provider is `mock`.

SQLite lives at `packages/database/prisma/dev.db` for local development. Run `pnpm prisma:db:create` before Prisma migration commands so the file exists at the schema-relative path Prisma expects.

## Smart DOCX Worker

Smart Field Detection Mode uses `python-docx` to inspect DOCX tables, cells, and paragraphs before the web app fills approved answers. Install the worker dependency in a Python environment:

```bash
python3 -m venv .venv-docx
.venv-docx/bin/pip install -r workers/docx/requirements.txt
```

Then set `LAMAR_DOCX_PYTHON` in `.env` if the app should use that virtualenv:

```env
LAMAR_DOCX_PYTHON=".venv-docx/bin/python"
```
