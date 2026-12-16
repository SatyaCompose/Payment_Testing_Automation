# Database Repo Patterns

Generic best practices for database work. Use Context7 for the underlying libraries, then follow whatever the repo already does.

## Keep data access in one layer

Construct the client and run queries through the repo's data-access layer (a db module, repository, or context object), not scattered across handlers. Find where the client is built and how it reaches call sites, then route new access the same way. Match the repo's existing convention.

## Use parameterized queries

Never interpolate user input into SQL strings. Use the ORM's bindings or parameterized query API. If the repo uses raw SQL, use its placeholder mechanism. Match the repo's existing convention.

## Import query helpers from one place

If the repo re-exports query helpers, operators, or the client from a single module to pin versions and avoid drift, import from there rather than reaching into the library directly. Match the repo's existing convention.

## Migration discipline

Generate migrations through the repo's migration tool and scripts; do not hand-edit applied migrations or change schema without one. Review the generated SQL before applying. Confirm how migrations run in CI versus local. Match the repo's existing convention.

## Schema organization

Place new tables, models, or entities where the repo already keeps them (single schema file, per-domain modules, or entity classes) and wire them into whatever the migration tool discovers. Match the repo's existing convention.

## Transaction boundaries

Wrap multi-statement writes that must succeed or fail together in a transaction, using the data layer's transaction API. Keep boundaries tight and side effects outside the critical section. Match the repo's existing convention.

## Idempotent writes

For retried or webhook-driven writes, make them idempotent: use upserts with a unique key, dedupe keys, or guarded inserts so re-runs do not duplicate rows. Match the repo's existing convention.

## Review Checklist

- [ ] I used Context7 for generic library/API uncertainty.
- [ ] I inspected the relevant repo files before choosing a structure.
- [ ] I reused existing helpers, clients, schemas, and runtime bindings where present.
- [ ] I did not create a parallel data store or client for data already available.
