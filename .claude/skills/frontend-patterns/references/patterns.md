# Frontend Patterns: Local Patterns

Best-practice patterns for UI structure. Use Context7 for the underlying libraries, then apply the constraints the repo already follows.

## Place data fetching at the right boundary

Fetch where the framework intends (server loader, route handler, or a client query hook), not wherever it is convenient. Mixing them causes double-fetching and hydration mismatches. Find where existing screens fetch and match the repo's existing convention.

## Keep the client/server boundary explicit

Server-side code (loaders, server components, secrets, direct DB or API access) must not leak into client bundles, and client-only code (browser APIs, event handlers, effects) must not run server-side. Mark the boundary the way the framework requires. Match the repo's existing convention.

## Colocate state where it is used, lift only when shared

Keep state in the component that owns it; lift to a shared store or context only when multiple consumers genuinely need it. Distinguish server cache (from a query library) from UI state; do not duplicate one inside the other. Match the repo's existing convention.

## Call query/mutation builders correctly

If the data layer exposes option builders or hook factories, invoke them as the library documents (often called per use, not stored as a stale reference). A misused builder silently produces a broken config. Match the repo's existing convention.

## Handle the full loading/empty/error/success matrix

Every data-driven view needs all four states: loading, empty, error, and success. Do not ship only the happy path. Reuse the repo's existing loading and error components. Match the repo's existing convention.

## Reuse existing clients, hooks, and components

Before adding a fetcher, provider, store, or route, search for one that already exists and extend it. Match the repo's existing convention.

## Review Checklist

- [ ] I used Context7 for generic library/API uncertainty.
- [ ] I confirmed the repo's framework, router, and data layer before choosing a structure.
- [ ] I reused existing helpers, clients, hooks, components, or providers where present.
- [ ] I covered loading, empty, error, and success states.
- [ ] I did not create a parallel client, provider, or state store for data already available.
