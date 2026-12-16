# Frontend Patterns: Gotchas

Failure-mode categories to check before changing data-fetching or rendering flows. Confirm each against the repo's actual code, not against a generic example.

## Conditional navigation and step flows

Check whether routing or wizard logic accounts for conditionally skipped or hidden states. Naive index increment/decrement or hardcoded "next" targets can land on a hidden step and render nothing. Trace how the existing flow computes the next renderable view.

## Client/server boundary leaks

Check whether server-only code (secrets, server APIs, loaders) stays out of client bundles, and whether client-only code (browser globals, event handlers) is not invoked server-side. Boundary violations often fail only at runtime or in production builds.

## Async params and awaited values

Check whether route params, search params, or framework data that may be async are awaited before field access. An un-awaited value can read as undefined while still typechecking. Confirm the framework's current contract via Context7.

## Effect timing and double-fetching

Check whether data is hydrated or fetched at the right lifecycle point. Doing setup in an effect that the framework expects in an initializer (or vice versa) causes double-fetch, flashes of empty state, or stale renders.

## Mutex and submit guards

Check whether single-submit guards keep their atomicity. Replacing a synchronous in-flight flag with an async-derived flag can re-open a window for duplicate submissions.

## Input and event handling across environments

Check whether key/event handling covers the environments the UI runs in (different browsers, terminals, or devices may emit different sequences). Do not simplify multi-case handling without confirming each case is unused.

## Failure Modes To Check

- Side effects happen before guards.
- Generic library examples conflict with the repo's runtime or deployment constraints.
- A new abstraction duplicates an existing helper, client, hook, component, or route.
- The implementation claims a behavior that no edited code actually performs.
