# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Working rules (apply to every conversation)

The owner of this repo wrote it themselves and is **learning web development**. These rules override default brevity:

1. **Explain every change in detail, in Persian.** For each edit: what the problem was, why it is a problem, what the fix does line by line, and what would break if it were done differently. Never hand back a silent diff or a one-line summary. Prefer showing before/after code and naming the concept involved (e.g. mass assignment, middleware order, Mongoose populate) so the concept transfers to other projects.
2. **Write clean, standard code.** Consistent layering (`routes → controllers → services → repositories → models`), one error-handling convention, one response shape, validation at a single well-defined layer, no leftover `console.log`, no dead code. When touching a file that violates an existing convention, fix the convention rather than copying it.
3. **Change one thing at a time.** Work through problems one by one, explain and confirm each before moving to the next, instead of a large sweeping refactor.

## Commands

```bash
npm install          # install dependencies
npm run dev          # nodemon src/server.js (development)
npm start            # node src/server.js
npm run seed         # wipe + reseed products from src/data/products.js
npm run products     # dump products to stdout (dev helper)
                     # flags: -- --limit=5 --discounted --featured
```

There is no test runner, linter, or formatter configured. Any new dev-helper script belongs in `src/scripts/` with an `npm run` entry, starts with `import "dotenv/config"`, and connects through `src/config/db.js` — never with a hardcoded connection string, and never named `test-*.js` at the repo root (a future test runner would pick those up).

`npm run seed` calls `Product.deleteMany()` before inserting, so it destroys all existing product documents.

Requires a running MongoDB and a `.env` file (see `.env.example`): `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN` (comma-separated; empty means allow any origin, dev only).

## Architecture

Express 5 + Mongoose, ESM only (`"type": "module"` — every relative import needs the `.js` extension).

`src/server.js` connects Mongo via `src/config/db.js`, then listens. `src/app.js` holds all middleware, route mounting, and the global error handler. `server.js` and `src/scripts/seedProducts.js` both start with `import "dotenv/config"` as their **first** import — ESM evaluates imports in source order, so this guarantees `.env` is loaded before any other module body runs, which is what makes top-level `process.env` reads in `app.js` safe.

### Layering

Every module follows `routes → controllers → services → repositories → models`, with Yup schemas in `src/validations/`. Responsibilities:

- **Controllers** read `req`, call one service method, and shape the HTTP response. No Mongoose, no business rules, no `res.status(4xx/5xx)`.
- **Services** own business rules and normalize/validate untrusted input into domain options. They speak domain language, not Mongo query syntax.
- **Repositories** are the only place that touches a model. They translate domain options into Mongo filters (see `buildFilter`/`SORT_MAP` in `src/repositories/product.repository.js`).

### Validation

**All input validation happens at the route layer, via `validate(schema, source)` from `src/middlewares/validate.middleware.js`.** Never validate inside a controller or service — services may assume `data` is already shaped and only enforce business rules (ownership, cart not empty, stock). The middleware replaces `req[source]` with the cleaned value (`abortEarly: false`, `stripUnknown: true`), so unknown fields never reach a model — this is what blocks mass assignment.

`source` may be `"body"` (default) or `"params"` only. `req.query` cannot be validated this way because Express 5 makes it non-assignable; services normalize query params themselves.

Use `objectId()` from `src/validations/common.validation.js` for any id field so bad ids fail as a 400 with a Persian message instead of surfacing as a Mongoose `CastError`.

`POST /api/orders` and `POST /api/checkout` share `orderSchema` — they build the same order, so they must not drift apart.

### Error handling

One convention, no exceptions: **services throw `AppError(message, statusCode)`; controllers only `next(error)`; `src/middlewares/error.middleware.js` is the single place an error becomes an HTTP response.** Never write `res.status(4xx/5xx)` inside a controller.

`errorHandler` translates Yup `ValidationError` → 400 (with a `details` array), Mongoose `CastError` → 400, Mongoose `ValidationError` → 400, duplicate-key `11000` → 409, malformed JSON → 400, and anything else → a generic 500 (the real message is logged to the console, never sent to the client). `notFoundHandler` runs after all routes and produces a 404 `AppError`. Both are registered last in `app.js`, in that order.

Response shapes are still inconsistent: most modules return `{ success, message, data }`, but products return `{ success, count, total, page, pages, products }` and `{ success, product }`. That shape is kept deliberately for now because the frontend depends on it — changing it is a breaking API change.

### Auth

`src/services/jwt.service.js` signs a payload of `{ id, role }` only. `authMiddleware` (Bearer token) sets `req.user` to that decoded payload, so **the user id is `req.user.id`, never `req.user._id`**. Most controllers use `req.user.id`; `checkout.controller.js` defensively falls back across `_id || id || userId`.

Route-level protection: `/api/auth` and `/api/products` are public; addresses, cart, orders, and checkout apply `router.use(authMiddleware)` (or per-route for checkout). There is no admin/role guard anywhere despite `role` existing on the User model — product write endpoints are simply not exposed.

### Cart / order / checkout flow

`Cart` is one document per user with embedded `items` (`product`, `quantity`, and `price` snapshotted at add-time as `discountPrice || price`). `cartRepository.findByUser` always populates `items.product`, so cart items may be either an ObjectId or a populated doc — `cart.service.js` normalizes via its local `getProductId()` helper. Cart writes go through `cartRepository.save(cart)` after mutating the doc in memory.

`orderService.create()` is where the money math lives: it re-reads prices from the populated products (ignoring the cart's snapshot price), applies `shippingCost = subtotal >= 5,000,000 ? 0 : 150,000`, hardcodes `discount = 0`, snapshots title/image/price into `order.items`, reserves stock, creates the order, then empties the cart. `checkout.service.js` is a thin pre-check (non-empty cart, address exists and belongs to the user) that delegates to `orderService.create()` — so `POST /api/checkout` and `POST /api/orders` create the same order, the latter without the ownership pre-check (the service re-checks via `findByIdAndUser`).

**Stock is decremented at order time**, not at add-to-cart time. `productRepository.decreaseStock` does a conditional atomic update (`{ _id, stock: { $gte: qty } }` + `$inc: -qty`) and returns `null` when there isn't enough stock — the `stock >= qty` check lives inside the query, so there is no check-then-write race. `orderService.reserveStock()` reserves every item in parallel and, if any fails, calls `releaseStock()` to hand back the ones that succeeded, then throws a 400. Local MongoDB runs standalone (no replica set), so **multi-document transactions are not available** — this compensation pattern is the substitute. Anything that cancels an order in the future must call `releaseStock()` itself.

### Addresses

`addressService` maintains the "exactly one default" invariant itself: the first address a user creates is forced `isDefault: true`, setting a new default calls `clearDefault(userId)` first, and deleting the default promotes the first remaining address.

### Products

Query params accepted by `GET /api/products` (parsed in `product.service.js`): `brand`, `category` (comma-separated or repeated), `search`, `minPrice`/`maxPrice` (applied to the **effective** price via `$expr` + `$ifNull`), `discount=true`, `featured=true`, `sort=newest|price_asc|price_desc|rating`, `page`, `limit` (capped at 60). Anything invalid falls back to a default instead of erroring. Note that `price_asc`/`price_desc` sort by the raw `price` field, not the effective price — fixing that requires an aggregation pipeline.

`slug` is `required` + `unique`, but only the seed script generates one (slugified title + random suffix), so any code path creating a product must supply a slug. `discountPrice` defaults to `null` and, when set, is the effective price everywhere; the seed script fabricates a 20% discount for products over 3,000,000.

`src/routes/product.routes.js` registers `/brands`, `/categories`, `/featured`, `/discounts`, `/newest` **before** `/:id` — keep new literal product routes above the `/:id` catch-all.

### Middleware stack

`app.js` order (order matters — Express runs them top to bottom): `helmet` → `cors` → `compression` → `express.json({ limit: "100kb" })` → `sanitizeBody` → `morgan` → `apiLimiter` on `/api` → routes → `notFoundHandler` → `errorHandler`.

Rate limits live in `src/middlewares/rateLimit.middleware.js`: `apiLimiter` (300 per 15 min, all of `/api`) and `authLimiter` (10 per 15 min, `skipSuccessfulRequests`), applied per-route to `POST /api/auth/register` and `POST /api/auth/login` only — not to `GET /api/auth/profile`. Both reject via `next(new AppError(..., 429))` so 429s have the same body shape as every other error.

**Do not add `express-mongo-sanitize` or `hpp` — both were uninstalled because they are broken under Express 5.** `req.query` there is a getter with no setter and is recomputed on each access, so it is neither assignable nor mutable:

- `express-mongo-sanitize@2` assigns to `req.query` and throws `TypeError: Cannot set property query of #<IncomingMessage> which has only a getter` — every request 500s. Replaced by `src/middlewares/sanitize.middleware.js`, which strips keys matching `/^\$|\./` from `req.body` only.
- `hpp` silently does nothing to `req.query` (it returns 200 but duplicate params survive) — security theatre.

Query strings need no sanitizing anyway: Express 5's default query parser is `simple`, so `?a[$ne]=1` yields the literal key `"a[$ne]"`, never a nested object. Services still normalize query params defensively (see `toList`/`toPositiveInt` in `product.service.js`), which also neutralizes duplicate-param arrays.

`cookie-parser` and `multer` remain in `package.json` but are unused. Auth tokens are returned in the response body, not cookies.
