# Auth & Security Patterns

Best-practice patterns for auth work. Use Context7 for the underlying libraries, then apply these, and always match the repo's existing convention.

## Authenticate, then authorize

Identity is not permission. After confirming who the caller is, separately check they may perform this specific action on this specific resource. Match the repo's existing convention.

## Validate sessions and tokens server-side

Trust nothing the client asserts about identity, role, or plan. Re-validate the session/token on the server for every protected request, near the boundary, before any side effect. Match the repo's existing convention.

## Handle cookies and tokens securely

Use HttpOnly, Secure, and an appropriate SameSite on session cookies; scope tokens narrowly and give them sane expiry. Store credentials where the repo already stores them, never in plaintext you invent. Match the repo's existing convention.

## Enforce least privilege and ownership

Scope every query and mutation to the caller's tenant/user; check resource ownership before read or write. Grant the narrowest role or scope that works. Match the repo's existing convention.

## Rate-limit sensitive endpoints

Throttle login, signup, OTP, token exchange, and recovery to slow brute force and abuse. Reuse the repo's existing rate-limit mechanism rather than inventing one. Match the repo's existing convention.

## Order guards before side effects

Run authentication, authorization, and validation before mutating state, sending mail, or charging. Default guards to fail-closed. Match the repo's existing convention.

## Review Checklist

- [ ] I used Context7 for generic library/API uncertainty.
- [ ] I discovered and inspected the repo's auth files before choosing a structure.
- [ ] I reused existing helpers, clients, schemas, and guards rather than parallel ones.
- [ ] Authorization (not just authentication) runs on every protected action I touched.
