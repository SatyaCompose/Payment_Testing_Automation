# Infrastructure Repo Patterns

Generic best-practice patterns for this domain. Use Context7 for the underlying libraries, then apply the repo's actual conventions. Discover the real files and commands; do not assume any specific stack.

## Read env and secrets through the typed runtime boundary
Access config via the request/runtime context the platform provides, not `process.env` at module load in edge/serverless code. Find how this repo surfaces env (an env-schema module or typed binding) and match the repo's existing convention.

## Construct clients and resources per-request when they depend on request-scoped env
Anything that needs request-scoped bindings (db clients, auth, third-party SDKs) is built per request, not hoisted to module scope where it would capture stale or missing env. Match the repo's existing convention.

## Declare bindings and resources in deploy config, then thread them through
New bindings, secrets, queues, schedules, or stores belong in the repo's deploy/IaC config and the typed runtime env, not hand-edited generated output or hard-coded ids. Find where the repo declares infrastructure and match the repo's existing convention.

## Prefer platform-native primitives over hand-rolled ones
For rate limiting, scheduling, background work, durable state, and pooling, use the platform primitive the deploy config exposes rather than an in-process or global substitute. Match the repo's existing convention.

## Run the project's own build, release, and env commands
Use the scripts and task runner the repo defines; do not assume a package manager or script names. Confirm command names from the manifest and CI config, then match the repo's existing convention.

## Review Checklist
- [ ] I used Context7 for generic library/API uncertainty.
- [ ] I discovered and inspected the real deploy, runtime, and env files before choosing a structure.
- [ ] I reused existing helpers, clients, bindings, and config where present.
- [ ] I did not create a parallel client, endpoint, or state store for capabilities already available.
