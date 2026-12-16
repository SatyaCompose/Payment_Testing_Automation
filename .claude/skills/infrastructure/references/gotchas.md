# Infrastructure Gotchas

Failure-mode categories that bite in this domain. These are checks, not literal incidents; verify each against the repo's actual config.

## Env and secrets wiring
- Check whether config is read at module load instead of through the per-request runtime boundary (breaks on edge/serverless isolates).
- Check whether a new binding/secret was added to runtime code but never declared in the deploy/IaC config, leaving it undefined at runtime.
- Check whether env loaded from multiple files or sources can be silently missing locally (undefined rather than a thrown error).

## Two surfaces, two conventions
- Check whether different parts of the system (e.g. one app vs another, dev vs prod) provide the same dependency via different mechanisms (raw URL vs binding), so values get mixed up and compile but fail at runtime.

## Resource lifecycle and naming
- Check whether IaC will create a duplicate vs adopt an existing resource, and whether renaming a resource silently provisions a second one.
- Check whether resource ids/names are hard-coded where they should come from config or bindings.

## Schedules and background work
- Check whether a scheduled/background handler is actually registered in the deploy config, not just present in code.
- Check whether background work runs through the runtime lifecycle hook (so it is awaited) instead of unawaited fire-and-forget.

## Side effects and duplication
- Check whether side effects happen before guards or validation.
- Check whether generic library examples conflict with the repo's deployment/runtime constraints.
- Check whether a new abstraction duplicates an existing helper, client, binding, or store.
- Check whether the implementation claims a behavior that no edited code actually performs.

## Destructive production changes
- Check whether a command about to run targets production (a live database, a live deployment, real customer data) and whether it is destructive or irreversible; if so, stop and ask the user in plain words before running it.
- Check whether a backup or a scratch/staging copy exists before a change that could drop or rewrite data.
