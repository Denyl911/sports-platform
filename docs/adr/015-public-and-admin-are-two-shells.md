# The public site and the admin are two shells, split by a pathless route

**Status:** accepted
**Topic:** ui, routing

## Context

Every route rendered inside the root, and the root wrapped the tree in `Header` and `Footer` ([`apps/web/src/routes/__root.tsx`](../../apps/web/src/routes/__root.tsx)), so `/admin` paid for the public chrome and the public ticker above its own 1080px page. The P0 shell entry in [`docs/todo.md`](../todo.md) additionally asks for a full-height body and an admin that lives at viewport width; a chrome shared by everyone makes the admin shell a tenant of the public one instead of a peer.

## Decision

**The root renders providers and the document only; presentation is a route tree decision.** The public routes live under `routes/_public/` with a pathless layout ([`_public/route.tsx`](../../apps/web/src/routes/_public/route.tsx)) that renders the floating header and the `Outlet`; `/admin` is its own layout ([`admin.tsx`](../../apps/web/src/routes/admin.tsx)) with a `min-h-dvh` grid, a sticky sidebar and a topbar. Login, registration and the invitation page stay outside both shells, because they are centered tasks with no navigation. `body` is the `min-h-dvh` flex column, so a short route fills the viewport instead of exposing the browser canvas.

Route file names move under `_public/` and their `createFileRoute` ids gain the `/_public` prefix; URLs do not change, which is why no link, redirect or E2E test moves with them. The generator owns [`routeTree.gen.ts`](../../apps/web/src/routeTree.gen.ts), so the tree is the source of truth for the new ids.

## What was rejected

- **Conditional chrome inside `__root`** (render the header unless the path starts with `/admin`). It is cheap today and couples every future shell to a string test in the root; the pathless layout makes the same decision where the router already makes it, and a shell can be added without editing the root.
- **A second root or a duplicated router entry.** Two mounted roots would split the query cache and the auth context; the pathless layout keeps one tree.
- **Leaving the admin nested under the public header.** That is the defect: public nav, ticker, footer and the 1080px cap inside the admin.

## Consequences

A new public page is a file under `routes/_public/`; a page that needs no header is a sibling route (as `auth/` and `invite/` are). The admin keeps its own nav data, and role adaptation of that nav ([`docs/todo.md`](../todo.md)) now has a shell that can vary per role without touching the public tree. Measured in the browser: `/admin` has no `header`/`footer` from the public site, the sidebar is `h-dvh`, and short public routes fill the viewport in both themes.