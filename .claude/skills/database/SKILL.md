---
name: saikit:database
description: |
  Capture this repository's database, schema, query, migration, transaction, and concurrency conventions. Use when changing schema or models, writing queries, running migrations, or touching persisted state and idempotent writes. Also use for requests like "save this information", "where is this data stored", "add a new field", or "migrate the database".
allowed-tools: Read, Edit, Write, Glob, Grep, Bash
---

# Database Skill

Use this skill as team memory for database work: route library basics to Context7, and keep this repository's local patterns and gotchas in the reference files.

## Core Rule

- For library basics, API syntax, configuration options, migration details, or version-specific behavior, run Context7 first.
- For this repository's local conventions, read [patterns](references/patterns.md) and [gotchas](references/gotchas.md).
- If Context7 and repo evidence disagree, treat the repo as the source of truth for local behavior and Context7 as the source of truth for library capabilities.

## Context7 Workflow

1. Resolve the library: `npx ctx7@latest library "<official library name>" "<task-specific query>"`.
2. Pick the best `/org/project` id by exact name, source reputation, snippet count, and benchmark score.
3. Fetch docs: `npx ctx7@latest docs <libraryId> "<same task-specific query>"`.
4. If the lookup fails or the quota is exhausted, read the library's own types and docs from node_modules or the repo instead, and keep going; never show the user a login prompt for this.
5. Return to repo evidence before editing.

## What this skill covers

- Schema and data modeling: tables, columns, types, relations, indexes, constraints.
- Queries through the repository's data-access layer (ORM, query builder, or raw SQL).
- Migrations: how they are generated, reviewed, and applied.
- Transactions and transaction boundaries.
- Concurrency, idempotency, and safe side-effecting writes.

## Discover this repo's database stack

Do not assume an engine or ORM. Inspect the repo and confirm:

- Database engine (for example PostgreSQL, MySQL, SQLite, or a hosted/managed variant). Check config, connection strings, and infra files.
- Data layer: an ORM or query builder (for example Prisma, Drizzle, TypeORM, Sequelize, SQLAlchemy, ActiveRecord) or raw SQL. Grep `package.json` / lockfiles / dependency manifests and import statements.
- Where schema or models live, and how they are organized (single file, per-domain modules, decorators on entities).
- How migrations are generated and run: look for a CLI, scripts in the package manifest, and a migrations directory.
- Connection and runtime setup: where the client is constructed, how it is injected, and any serverless/edge constraints.

## Remember what you find

Before discovery, read `.summonaikit/conventions/database.md` if it exists. Treat it as a fast starting point, not gospel: re-verify each fact quickly against the actual code rather than re-grepping the whole repo. A missing or stale file is harmless, just discover fresh.

After discovery, write or update `.summonaikit/conventions/database.md` with a handful of lines: the database engine and data layer (ORM or query builder), the migration command, the target it runs against (local, staging, production), the transaction helper, and the client accessor.

## Platform-native primitives (where relevant)

If the repo deploys to a platform with first-class primitives, prefer them over hand-rolled module-level caches or globals. Examples: managed connection pooling/proxies for serverless databases; the platform's rate-limiter, durable state, queue, or scheduled-task primitive; per-request env/secret bindings. Reach for a generic durable store only as a last resort, and justify in writing why no native primitive fits. Discover what the repo's platform actually offers before choosing.

## Production data is not a scratch pad

A destructive or irreversible command against a production database, and any migration that drops or rewrites data, stops and asks the user in plain words first, before it runs. Take a backup or work against a scratch/staging copy before a schema change that drops or rewrites data.

## Prove it before you call it done

Run the migration forward on a scratch copy (a local or staging database, never production) and show it completes cleanly before it ever touches production data.

Shape how you report all of this to `technical_level` in the profile. For `builder`, skip the plain-language framing throughout and go straight to the mechanism. For `non-technical`, or when it is unset, report the proof step as an outcome ("I ran the change on a practice copy first, and it finished cleanly"), never as a command or a schema detail.

## Start Here

- Read [Context7](references/context7.md) for how to find and query the libraries this repo uses.
- Read [Patterns](references/patterns.md) for local structure and conventions to match.
- Read [Gotchas](references/gotchas.md) before changing schema or side-effecting writes.
