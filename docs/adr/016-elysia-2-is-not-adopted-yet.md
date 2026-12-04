# Elysia 2 is not adopted yet: its schemas and the derived contracts do not meet

**Status:** accepted
**Topic:** api, dependencies, contracts

## Context

P4 asks to evaluate Elysia 2 and Eden 2, migrate if viable and verify nothing breaks. The API is Elysia 1.4.32 with `@elysia/cors`, `@elysia/jwt`, `@elysia/openapi`, Eden 1.4.10 and OpenAPI generated from the route options; the contracts are TypeBox schemas *derived* from the Drizzle tables through `drizzle-orm/typebox-legacy` (ADR 001), and the client is the treaty typed against the app (ADR 003). Errors are `DomainError` mapped to one `{ message }` shape (ADR 004).

Elysia 2 is a complete rewrite: it publishes `2.0.0-beta.32` on `next` and `2.0.0-rc.6` on `rc`; its peer dependency is **`typebox >= 1.3.0`**. `@elysia/cors@2.0.0-beta.2`, `@elysia/jwt@2.0.0-beta.1`, `@elysia/openapi@2.0.0-beta.6` (which also peers `@scalar/types`) and `@elysia/eden@2.0.0-beta.6` exist. The migration also swaps the route argument order (`verb(path, handler, hook)` → `verb(path, hook, handler)`), removes `onError`'s `code`, removes `.macro(name, definition)`, renames `resolve` to `derive`, makes WebSocket opt-in, and changes default errors to RFC 9457 problem+json.

## Decision

**Stay on Elysia 1.4.x and Eden 1.4.x; do not migrate now.** A detached worktree at HEAD was moved to Elysia `2.0.0-beta.32`, the plugin betas and Eden `2.0.0-beta.6`, and the migration was exercised rather than reasoned:

- The legacy derived schema registers as **not a schema** (`[Elysia] POST /echo: "body" is not a schema`), and wrapping it with Elysia 2's `t.Omit` produces `{ "type": "object", "properties": {} }`: every payload, valid or not, answered 200. That is a silent loss of the contract, not a cosmetic warning.
- Moving to Drizzle `1.0.0-rc.6` and its `drizzle-orm/typebox` integration with `typebox@1.4.7` made registration pass, but a valid body came back **422** and a route with a derived `response` schema answered **500 `internal-server-error`**. The integration is still not compatible with Elysia 2's schema expectations.
- A codemod run reports 114 edits (106 route argument swaps, 2 macro `resolve`→`derive`, 7 WebSocket forms) but also writes `"elysia": "rc"` into the **root** `package.json`; the API alone went from green to **480 type errors** on the bump, dominated by route order, `onError`'s removed `code`, macros and response schemas.
- Default Elysia 2 errors are `application/problem+json` with `{ type, code, title, status, detail }`; the repo's tests and client depend on the `{ message }` shape (ADR 004), so the error contract would need a deliberate mapper or an ADR amendment in the same change.

The blocker is the contract layer, not Eden: the Eden 2 client typecheck passed and still exports the treaty. The repeated condition to reconsider is concrete: a Drizzle integration that emits TypeBox 1.x objects Elysia 2 can validate for both request and response schemas, and Elysia 2 plus its plugins on a stable channel. When that happens, the route swap is codemod-shaped; the error contract is the part that needs a decision first.

## What was rejected

- **Forcing Elysia 2 with the legacy schemas.** Measured above: registration failure or silent validation loss. Shipping that would trade a beta dependency for a broken contract, the opposite of the derived-schema rule (ADR 001).
- **Hand-writing or wrapping the schemas for Elysia 2.** A hand-written mirror is the bug ADR 001 refuses, and `t.Omit` over the legacy schema is the wrapper that emptied it.
- **Adopting the beta/rc now and rewriting the error contract simultaneously.** Two breaking changes in one step with no stable target; ADR 004's single error shape is a user-facing contract and deserves its own change once the framework is stable.
- **`eden-tanstack-query`.** The client already owns its TanStack Query hooks, keys and invalidation per domain; the plugin targets Eden's treaty and would add a second convention for the same calls. It is not adopted now and would be evaluated only if the hooks were rewritten wholesale.

## Consequences

No runtime or dependency change lands. The API stays on `elysia@^1.4.29` / `@elysia/eden@^1.4.10` and the derived contracts stay on the legacy TypeBox bridge. The spike's worktree was removed; P4 leaves [`docs/todo.md`](../todo.md) because it is now a decision, and the evaluation is repeatable from this record. Reopen it when the Drizzle TypeBox 1.x integration validates both directions against Elysia 2, or when Elysia 2 accepts Standard Schema/plain JSON Schema for responses; then the codemod covers the route and macro forms and the error middleware is the design work.