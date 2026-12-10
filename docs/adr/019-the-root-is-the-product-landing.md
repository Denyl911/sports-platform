# The root sells the product; competition lives in its own routes

**Status:** accepted
**Topic:** ui, routing, product

## Context

The root route was the competition home: featured tournaments, live matches and recent results, all fetched through a loader. The product is now presented as a SaaS, and the competition already has routes of its own (`/tournaments`, `/matches`, `/t/:slug`, `/stages/:stageId`, `/sports`). A visitor landing on `/` needs to understand what the service does before choosing a tournament, and a marketing page should not depend on the API being up.

## Decision

**`/` is the SaaS landing; the competition keeps its routes.** The landing (`_public/index.tsx`) renders the hero, the feature grid, how it works, the pricing section and the FAQ with no loader and no API query. The public header gains product anchors (`Producto`, `Precios`) next to the competition links, and the public layout gains a site footer. Plans and FAQ copy live in [`apps/web/src/lib/site.ts`](../../apps/web/src/lib/site.ts) as structure with placeholder prices until subscriptions are modeled in the domain.

## What was rejected

- **Keeping the competition home at `/` and putting the marketing on `/pricing` or `/product`.** The root is the first impression; hiding the pitch behind a nav link keeps the data dependency and the spectator framing on the front door.
- **A second copy of the landing for a `/home` route.** Two files rendering the same sections drift; the root is the only marketing entry.
- **Loading sports, tournaments or live matches on the landing to look alive.** The static bracket preview and the copy already explain the product; an API dependency would make the front door fail with the API.
- **Linking pricing to a billing page that does not exist.** The section is an anchor on the landing and the plans are placeholders; a real page arrives with the subscription model.

## Consequences

The root has no loader, so it renders even with the API down. Product nav items are hash links (`/#producto`, `/#precios`) resolved by the router, and competition links keep their own active state. The footer is part of the public shell, not each page. Modeling subscriptions is a separate item in [`docs/todo.md`](../todo.md).
