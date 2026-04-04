# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Curriculum Management System

A full-featured Curriculum Management System (CMS) web app as part of a School Management System (SMS).

### Artifact: `artifacts/curriculum`
- Preview path: `/`
- Blue sidebar (#1d4ed8), white main content, card-based layout

### Pages
- **Dashboard** — System module overview + live stats (programs, subjects, entries)
- **Curriculum Manager** — Assign subjects to programs by year/semester with filter UI
- **Subjects** — CRUD table of all subjects with search
- **Programs** — CRUD card grid of all academic programs
- **Learning Materials** — Subject browser/search with curriculum context
- **Teacher Assignment** — User management (students/admin/teacher)
- **Reports** — Curriculum reports per program (printable)
- **Settings** — System info panel

### API Routes (artifacts/api-server)
- `GET/POST /programs`, `GET/PATCH/DELETE /programs/:id`
- `GET/POST /subjects`, `GET/PATCH/DELETE /subjects/:id`
- `GET/POST /curriculum`, `PATCH/DELETE /curriculum/:id`
- `GET/POST /users`, `PATCH/DELETE /users/:id`
- `GET /dashboard/summary`

### Database Tables (lib/db)
- `programs` — code, name, college, years, active
- `subjects` — code, name, description, units, type, lectureHours, labHours
- `curriculum_entries` — programId, subjectId, year, semester, prerequisiteSubjectId
- `users` — name, email, role, programCode, year

### Frontend Hooks (lib/api-client-react)
Generated from `lib/api-spec/openapi.yaml` via Orval. Import only from `@workspace/api-client-react`.
