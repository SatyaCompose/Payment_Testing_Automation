# Database Gotchas

Failure-mode categories to check before changing schema or side-effecting writes. These outrank generic library examples.

## Migrations that drop or lose data

- Check whether a generated migration drops a column, table, or constraint, or rewrites a type in a way that truncates existing rows.
- Check whether the change needs a backfill or a multi-step (expand, migrate, contract) rollout instead of a single destructive step.
- If the target is a production database, stop and ask the user in plain words before running anything destructive or irreversible; take a backup or use a scratch/staging copy first.

## N+1 queries

- Check whether a loop issues one query per item instead of a single joined or batched query.
- Check whether relations are eagerly loaded where the access pattern needs them.

## Missing unique constraints

- Check whether a value the code treats as unique is actually enforced unique at the database level, not just in application code.
- Check whether upserts and dedupe logic rely on a unique index that exists.

## Non-idempotent upserts and writes

- Check whether retried, queued, or webhook-driven writes can create duplicates.
- Check whether the conflict target on an upsert matches a real unique constraint.

## Connection handling on serverless/edge

- Check whether the client assumes persistent connections or a module-level pool that breaks on serverless/edge isolates.
- Check whether the repo's runtime requires a managed proxy, a specific client flag, or per-request connection setup, and follow what existing code already does.

## Env loading for migration and CLI tools

- Check where the migration tool reads its connection string from, and whether that path exists in every environment (local, CI, production).
- Check whether CI must provide the connection string directly rather than relying on a local env file.

## Side-effect ordering

- Check whether writes or external side effects happen before validation and authorization guards.
- Check whether background work started after a response can fail silently in some runtimes.

## Failure Modes To Check

- Generic library examples conflict with the repo's deployment or runtime constraints.
- New abstractions duplicate an existing helper, client, or schema.
- The implementation claims a behavior that no edited code actually performs.
