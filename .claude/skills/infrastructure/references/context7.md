# Infrastructure Context7 Reference

Identify the repo's real deploy platform and infra libraries before querying (see SKILL.md's "Discover this repo's infrastructure").

## Query starters by need

| Need | Query starter |
|---|---|
| Deploy target and runtime | "deploy config, runtime entrypoint, environment bindings for <platform>" |
| Environment and secrets | "environment variables, secrets, typed runtime config for <platform/framework>" |
| Build and release | "build command, output target, release/promotion config for <tool>" |
| Rate limiting / scheduling / background work | "rate limit binding, scheduled trigger, background task lifecycle for <platform>" |
| Durable/shared state and pooling | "KV, object store, queue, durable state, database connection pooling for <platform>" |

If the lookup fails or the quota is exhausted, read the library's own types and docs from node_modules or the repo and keep going; never show the user a login prompt.
