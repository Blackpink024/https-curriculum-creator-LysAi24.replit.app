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

## Features (Curriculum Builder Pro)

### Integration: Class Schedule System
- Dashboard card with Send Curriculum Data + Pull Schedules buttons
- Partner URL stored in localStorage (`cms_partner_class_schedule_url`)
- `POST /api/integrations/class-schedule` — receive schedule data
- `GET /api/integrations/class-schedule` — list received schedules (with LEFT JOIN subject/program names)
- `DELETE /api/integrations/class-schedule/:id` — remove entry
- `POST /api/integrations/push-curriculum` — push programs/subjects/curriculum to partner
- `POST /api/integrations/pull-schedules` — pull schedules from partner
- Schedules page with Day/Academic Year/Program filters, delete per row
- Setup Guide panel in Dashboard

### Integration: Enrollment System
- Dashboard card with Send Curriculum Data + Pull Enrollment Data buttons
- Partner URL stored in localStorage (`cms_enrollment_system_url`)
- `POST /api/integrations/enrollment-data` — receive enrollment data
- `GET /api/integrations/enrollment-data` — list received entries (with LEFT JOIN)
- `DELETE /api/integrations/enrollment-data/:id` — remove entry
- `POST /api/integrations/push-curriculum-to-enrollment` — push programs/subjects/curriculum
- `POST /api/integrations/pull-enrollment-data` — pull enrollment data from partner
- Enrollments page with Academic Year/Program filters, delete per row
- DB table: `enrollment_data` (id, subjectId FK, programId FK, section, studentCount, academicYear, semester, receivedAt)

### DB Tables
- `programs`, `subjects`, `curriculum_entries`, `users`, `class_schedules`, `enrollment_data`, `integration_requests`
