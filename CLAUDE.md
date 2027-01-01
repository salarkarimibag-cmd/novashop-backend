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
npm test             # all tests once (in-memory MongoDB, never Atlas)
npm run test:watch   # vitest in watch mode
npm run seed         # wipe + reseed products from src/data/products.js
npm run products     # dump products to stdout (dev helper)
                     # flags: -- --limit=5 --discounted --featured

npm run fix:address-defaults   # one-off repair: users left with no default address
                               # flags: -- --dry-run
npm run fix:cart-totals        # one-off migration: drop the stored totalPrice field
                               # flags: -- --dry-run
```

There is no linter or formatter configured. Any new dev-helper script belongs in `src/scripts/` with an `npm run` entry, starts with `import "dotenv/config"`, and connects through `src/config/db.js` — never with a hardcoded connection string, and never named `test-*.js` at the repo root (a future test runner would pick those up).

`npm run seed` calls `Product.deleteMany()` before inserting, so it destroys all existing product documents.

### Tests

Vitest + Supertest, files in `tests/**/*.test.js`. `tests/setup.js` (registered in `vitest.config.js`) gives every test file its own in-memory MongoDB (`mongodb-memory-server-core`, not `mongodb-memory-server`: the latter downloads a ~70 MB `mongod` binary in a postinstall script on every `npm install`, deploys included; `-core` downloads it on the first test run only, in `tests/globalSetup.js`, once before any test file starts: test files downloading it in parallel break the library's lock and fail at random), points `MONGODB_URI` at it, and refuses to run if that address is not `127.0.0.1`/`localhost`. This works because `app.js` never loads `.env` itself and `connectDB()` reads `MONGODB_URI` only on the first connection. Collections are emptied after each test, so tests never depend on each other's order. Tests import `app` directly; Supertest sends requests without opening a port.

Run tests through `npm test`, not `npx vitest`. The npm scripts go through `tests/runVitest.js`, which loads Vitest with an uppercase drive letter. Started from `c:\...` (as VS Code terminals often are), Vitest itself loads from `c:/` while test files import it from `C:/`; Node caches those as two modules, and every file fails with "Vitest failed to find the runner". Setting `root` in the config does not help: what matters is the path Vitest is loaded from. The launcher is not in `src/scripts/` and does not import `dotenv/config`, so tests never see the real `MONGODB_URI`. To run one file: `npm test -- tests/shipping.test.js`.

`.github/workflows/test.yml` runs `npm ci` and `npm test` on Linux for every pull request and every push to `main`. It needs no secrets, and none should be added: the tests must never be able to reach Atlas. A failing run shows on the pull request, but does not block merging unless branch protection requires the `test` check, and Vercel deploys `main` without waiting for it.

When fixing a bug, add a test that fails with the bug and passes with the fix, and check that it really fails by putting the bug back temporarily. A test that passes either way protects nothing. Morgan's request log appears in the test output; it writes straight to stdout, so Vitest's `silent` option cannot hide it.

Requires a running MongoDB and a `.env` file (see `.env.example`): `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN` (comma-separated; empty means allow any origin, dev only), `TRUST_PROXY` (count of proxy hops; empty/0 means the app is directly exposed).

## Architecture

Express 5 + Mongoose, ESM only (`"type": "module"` — every relative import needs the `.js` extension).

`src/server.js` imports `src/config/env.js` (right after `dotenv/config`, before `app.js`), then connects Mongo via `src/config/db.js`, then listens. `env.js` exits with a readable message if `MONGODB_URI` or `JWT_SECRET` is missing, and warns on a `JWT_SECRET` under 32 chars — without it a missing secret lets the server boot healthy and only fails inside `jwt.sign` on the first register/login, where `errorHandler` flattens it into a generic 500. It is intentionally **not** imported by `src/scripts/*`, which need only `MONGODB_URI`. `src/app.js` holds all middleware, route mounting, and the global error handler. `server.js` and `src/scripts/seedProducts.js` both start with `import "dotenv/config"` as their **first** import — ESM evaluates imports in source order, so this guarantees `.env` is loaded before any other module body runs, which is what makes top-level `process.env` reads in `app.js` safe.

`GET /health` calls `connectDB()` before it reads `readyState`. On Vercel `server.js` may never run, so `/health` can be the first request of a new process; without the call it reported a healthy database as disconnected (503) after every cold start. Both parts are needed: `connectDB()` keeps returning its first successful promise, so only `readyState` notices a connection that was lost later.

### Indexes and shutdown

Indexes are declared next to each schema (`schema.index(...)`) and built by Mongoose on connect. `Order` has `{ user: 1, createdAt: -1 }` for a user's own list (one compound index covers the filter and the sort), plus `{ createdAt: -1, _id: -1 }` and `{ status: 1, createdAt: -1, _id: -1 }` for the admin list, without and with its status filter. `Address` has `{ user: 1 }` only — the `{ isDefault: -1, createdAt: -1 }` sort is left to an in-memory sort because a user has a handful of addresses. `Product` has `{ createdAt: -1 }`, `{ brand: 1 }`, `{ category: 1 }`, `{ isFeatured: 1, createdAt: -1 }`, `{ rating: -1 }` — it is read-heavy (only the seed script writes), and without the sort indexes a large catalog fails outright with "Sort exceeded memory limit". There is deliberately **no** index on `discountPrice`: the query is `{ $ne: null }` and MongoDB cannot use an index effectively for a negation. Nor on `price`: the price sorts order by the computed effective price, which no index can cover (see Products). `Cart.user`, `User.phone`, and `Product.slug` are indexed as a side effect of `unique: true`.

`server.js` registers `SIGTERM`/`SIGINT` (stop accepting connections, drain in-flight requests, close Mongoose, exit 0, with a 10s `unref`'d force-exit timer) and `unhandledRejection` (same drain, exit 1). `uncaughtException` skips the drain and exits immediately — after one, process state can no longer be trusted, so continuing risks writing corrupt data; restarting is the process manager's job.

### Layering

Every module follows `routes → controllers → services → repositories → models`, with Yup schemas in `src/validations/`.

**Module style, no exceptions:** every controller, service, and repository is plain `const` arrow functions plus a single `export default { ... }` at the bottom, imported as one namespace (`import cartService from ...` → `cartService.addToCart(...)`). No `class` — none of them hold state, so a class is a namespace with a `this` hazard attached: pass a method somewhere as a callback and `this` is gone. No top-level `export const` either, so call sites always name their layer. Note `remove`, not `delete` — `const delete = ...` is a syntax error.

`src/utils/` and `src/validations/` keep named exports: they are bags of independent helpers, not one cohesive object. Middlewares default-export their single function, except `error.middleware.js` and `rateLimit.middleware.js`, which export two peers each by name.

Responsibilities:

- **Controllers** read `req`, call one service method, and shape the HTTP response. No Mongoose, no business rules, no `res.status(4xx/5xx)`.
- **Services** own business rules and normalize/validate untrusted input into domain options. They speak domain language, not Mongo query syntax.
- **Repositories** are the only place that touches a model. They translate domain options into Mongo filters (see `buildFilter`/`SORT_MAP` in `src/repositories/product.repository.js`).

### Validation

**All input validation happens at the route layer, via `validate(schema, source)` from `src/middlewares/validate.middleware.js`.** Never validate inside a controller or service — services may assume `data` is already shaped and only enforce business rules (ownership, cart not empty, stock). The middleware replaces `req[source]` with the cleaned value (`abortEarly: false`, `stripUnknown: true`), so unknown fields never reach a model — this is what blocks mass assignment.

`source` may be `"body"` (default) or `"params"` only. `req.query` cannot be validated this way because Express 5 makes it non-assignable; services normalize query params themselves.

Use `objectId()` from `src/validations/common.validation.js` for any id field so bad ids fail as a 400 with a Persian message instead of surfacing as a Mongoose `CastError`.

`POST /api/orders` and `POST /api/checkout` share `orderSchema` — they build the same order, so they must not drift apart. `checkout.routes.js` routes straight to `order.controller.js`'s `createOrder`, so this is now structural rather than a convention to remember.

### Error handling

One convention, no exceptions: **services throw `AppError(message, statusCode)`; controllers only `next(error)`; `src/middlewares/error.middleware.js` is the single place an error becomes an HTTP response.** Never write `res.status(4xx/5xx)` inside a controller.

`errorHandler` translates Yup `ValidationError` → 400 (with a `details` array), Mongoose `CastError` → 400, Mongoose `ValidationError` → 400, duplicate-key `11000` → 409, malformed JSON → 400, and anything else → a generic 500 (the real message is logged to the console, never sent to the client). `notFoundHandler` runs after all routes and produces a 404 `AppError`. Both are registered last in `app.js`, in that order.

Response shapes are still inconsistent: most modules return `{ success, message, data }`, but products return `{ success, count, total, page, pages, products }` and `{ success, product }`. That shape is kept deliberately for now because the frontend depends on it — changing it is a breaking API change.

### Auth

`src/services/jwt.service.js` signs a payload of `{ id, role, tokenVersion }` only. `authMiddleware` verifies the Bearer token, then **re-reads the user from the database** via `getAuthenticatedUser()` and sets `req.user = { id, role }` from that row, so both are current. So **the user id is `req.user.id`, never `req.user._id`**, and every controller reads `req.user.id`.

The per-request lookup is deliberate. A token is a fixed snapshot valid for 7 days, so a token-only check means deactivating a user (or demoting an admin) does nothing until it expires — `isActive` would be a field that looks like a kill switch but isn't one. The cost is one indexed `findById` per authenticated request; the alternative (short-lived access tokens plus a refresh endpoint) is the real fix if that ever becomes a bottleneck. `getAuthenticatedUser` throws 401 when the user row is gone and 403 when `isActive` is false.

**Replacing a password ends every session.** Tokens do not depend on the password, so without a check an intruder would keep access for up to 7 days after a reset. `User.tokenVersion` is copied into each token, and `getAuthenticatedUser` answers 401 when the two differ. A counter rather than a timestamp, because a token's `iat` has only one-second precision; it also rejects a token from a login that checked the old password while the reset was running. Every password change must go through `replaceMatchingPassword` in `user.repository.js` (behind `replacePassword` and `changePassword`), which writes the hash and increments the counter in one query. Tokens issued before this field existed count as version 0, so deploying it logged nobody out. The model's `toJSON` removes the field from responses.

`POST /api/auth/users/:id/temporary-password` lets an admin help a customer who forgot their password. The server generates it (`src/utils/temporaryPassword.js`), returns it once and stores only the hash; never log it. Nothing forces the user to replace it at the next login. Admins cannot use it on themselves, so a stolen admin token cannot change that admin's own password without knowing it.

`PUT /api/auth/password` lets a user change their own password. It answers with a new token in the same shape as login, because the change also ends the session that made it. A wrong current password is a 400, not a 401: the frontend treats a 401 on a request with a token as an expired session and logs the user out. The hash that was compared is part of the update's filter, so when an admin sets a temporary password in the meantime, someone holding the old password cannot overwrite it (409).

`login` checks `isActive` **after** verifying the password, not before — checking first would tell an attacker that a phone number has an account without knowing its password.

For the same reason `login` always runs `bcrypt.compare`, against `DUMMY_HASH` when the phone is unknown. Returning early there gave the same message but answered in about 6 ms instead of 66 ms (measured locally), so the response time revealed which phones have an account. `DUMMY_HASH` is generated at startup with `SALT_ROUNDS`, not hardcoded, so its cost cannot drift from the real hashes. Do not add an early `return` or `throw` before the comparison.

`register` and `updateProfile` check the phone first, but the unique index on `User.phone` is what guarantees it. When another request takes the phone between the check and the write, `rethrowTakenPhone` turns the `11000` into the same 409 message as the check, instead of the generic "phone تکراری است" from `errorHandler`.

Verifying the token and loading the user sit in **separate `try` blocks**: one `try` around both would report a database outage as "invalid token".

Route-level protection: `/api/auth` and `/api/products` (read endpoints) are public; addresses, cart, orders, and checkout apply `router.use(authMiddleware)` (or per-route for checkout). Admin-only endpoints are product writes (`POST/PUT/DELETE /api/products`), user management (`/api/auth/users*`, temporary passwords included) and order management (`GET /api/orders/admin`, `PATCH /api/orders/:id/status`, `PATCH /api/orders/:id/admin-cancel`). Their role guard, `src/middlewares/admin.middleware.js`, checks `req.user.role === "admin"` and is applied per-route, after `authMiddleware`, the same way checkout applies auth per-route rather than with `router.use`. It re-reads `req.user` the same way `authMiddleware` does — a role change (e.g. an admin demoting another admin) takes effect on the demoted user's very next request, not after their token expires.

### Cart / order / checkout flow

`Cart` is one document per user with embedded `items` (`product`, `quantity`, `price`). `cartRepository.findByUser` always populates `items.product`, so cart items may be either an ObjectId or a populated doc — `cart.service.js` normalizes via its local `getProductId()` helper.

**`totalPrice` is a virtual, not a stored field** (as are `itemsCount`, `shippingCost`, `payable` and `amountToFreeShipping`), so it cannot drift from `items` and needs no updating. The three shipping virtuals call the same `getShippingCost()` that `orderService.create()` uses, so a cart's `payable` equals the `totalPrice` of the order placed from it (`tests/cart.shipping.test.js` checks this end to end). They exist so the frontend can show checkout amounts without its own copy of the formula. An empty cart still reports the flat shipping rate: it cannot be ordered, so a special case would only add a second behaviour. It was stored once, which forced every quantity change into a read-modify-write just to recompute it. Because `toJSON` has `virtuals: true`, the API shape is unchanged. Documents written before this carried a stored `totalPrice`; it sits outside the schema, so Mongoose ignores it and the virtual wins either way. `npm run fix:cart-totals` `$unset`s it, refusing to run if any stored value disagrees with what `items` computes — a mismatch would mean the field held information that dropping it would lose.

**Quantity changes never read-modify-write.** Each goes through one atomic `findOneAndUpdate` in `cart.repository.js` — `incrementItemQuantity`, `decrementItemQuantity`, `pushItem`, `pullItem` — because the old pattern (load the cart, mutate in memory, `save()`) let concurrent requests overwrite each other's increments; ten parallel "add one" calls landed on a quantity of 3. The limits ride inside the query, not in JavaScript before it: increment matches only while `quantity <= stock - amount`, decrement only while `quantity > 1`, and `pushItem` only when `items.product` does not already contain the product. Each returns `null` when its condition fails; the service then calls `explainItemFailure()` to turn that `null` into the right 404 or 400. `pullItem` filters on `"items.product"` too, so removing something the cart does not contain is a 404 like `increase`/`decrease`, not a 200 that changed nothing — across this codebase, acting on a resource that isn't there is always a 404. Its filter runs against the stored ObjectId rather than the populated result, so an item whose product was deleted is still removable by id.

`addItemAtomically()` orders its four attempts by how common they are, so the usual path costs one cart query: increment → push → `ensureExists` + push → increment again. `ensureExists` (the upsert that creates the cart row, without `populate` since its return value is discarded) sits at step 3 rather than up front precisely so that adding to a cart that already exists never pays for it. Step 4 covers a rival request that inserted the same product between steps 1 and 2; `null` after all four means the stock ceiling was hit.

Note the `$elemMatch` in the increment/decrement filters. Writing `{ "items.product": id, "items.quantity": {...} }` instead would let the two conditions be satisfied by *different* array elements; `$elemMatch` pins them to one element, and that element is what the positional `$` then updates.

`healCart` still runs on whatever document these operations return, and writes its repairs atomically too, through `dropMissingProducts` and `updatePrices` (see below).

`getCartCount` and `explainItemFailure` are the two reads that skip `loadCart` (and therefore `healCart`). Both go through `findRawItems` — `select("items.product items.quantity").lean()`, no populate — for different reasons: `GET /api/cart/count` fires on every page load for the header badge and summing quantities needs neither the product documents nor a repair pass; `explainItemFailure` needs to check whether a given `productId` is still in the cart using the *raw* stored ObjectId, because a populated `item.product` would be `null` for a deleted product and could never match any `productId` (see below). The trade-off for `getCartCount` is that an item whose product was deleted still counts until the cart itself is read and healed.

**`cart.service.js` reads the cart only through `loadCart(userId)` for read-only paths, or through `cartRepository`'s atomic methods (`incrementItemQuantity`, `pushItem`, `ensureExists`, `decrementItemQuantity`, `pullItem`) for paths that write — never `cartRepository.findByUser` directly.** Every success path calls `healCart()` before returning to the caller (`loadCart` does it internally; the write paths call it explicitly once their atomic operation succeeds) — a self-healing step that repairs two things, and writes *only if* something actually changed:

- `pruneMissingProducts()` drops items whose product no longer exists. `populate` leaves those as `product: null`, so a plain truthiness filter (`item.product`) finds them; they can never be removed through the normal delete path (which matches on the raw stored id, not the populated one) and would block checkout forever.
- `refreshPrices()` re-reads each `item.price` from the live populated product. Without it the stored price is a snapshot from add-time that goes stale, so the cart total and the invoice disagree after any price change.

Both helpers fix the in-memory cart for the response and return what they changed: the ids of the deleted products and the new prices. **Never write a repair with `cart.save()`.** The cart was read a moment earlier, and `save()` writes prices by row number and rewrites `items` as a whole. When an order was placed in between, that left a line without a product in the cart, and every later `GET /api/cart` failed with a 500; a cleared cart came back, and concurrent increases were lost. Instead, `dropMissingProducts` removes only the given product ids, and `updatePrices` finds each line by its product id, so a line that is gone is simply not matched.

The deleted products' ids come from `cart.populated("items.product")`, which keeps the ids from before populate, in the order of `items`. `dropMissingProducts` uses `$filter` in an update pipeline rather than `$pull`, because `$pull` does not match a `null` element; that way carts broken by the old `save()` repair themselves on the next read.

`explainItemFailure` deliberately does **not** use `loadCart`: `loadCart`'s `healCart()` step would prune the very item the caller is asking about if that item's product was deleted, and then the search for it would fail regardless — turning a diagnostic read into a write, and reporting the wrong reason for the failure (e.g. "product not in cart" instead of "quantity can't go below 1"). Reading through `findRawItems` instead keeps the check read-only and correct even for an item whose product is gone.

**`GET /api/cart` never writes.** A user who has not added anything yet has no `Cart` document; `getCart` returns `cartRepository.buildEmpty(userId)` — an unsaved Mongoose doc, so the JSON (including the `itemsCount` virtual and `id`) matches a real cart. The row is created on the first add, through `cartRepository.ensureExists`, which is a single `findOneAndUpdate` with `upsert` + `$setOnInsert`. That replaced a check-then-create pair whose gap let two concurrent requests both try to insert; because `user` is unique on `Cart`, the loser got a `11000` surfaced to the user as "user تکراری است". The repository still catches `11000`, but doesn't need to re-read: its return value is discarded either way (`addItemAtomically` only cares that a cart row now exists by this point), and the rival's upsert already created it, so the next `pushItem` call succeeds against the now-existing document.

`src/utils/price.js` exports `effectivePrice(product)` = `discountPrice ?? price`. **`??`, not `||`** — the model's "no discount" value is `null`, so `||` would also discard a legitimate `discountPrice` of 0. This is the single source for that formula; cart and order both call it, which is what keeps the cart total and the order subtotal from drifting apart. Never re-inline the expression.

**`orderService.create()` claims the cart atomically before doing anything with it.** `cartRepository.claimForOrder` is one `findOneAndUpdate` filtered on `{ user, "items.0": { $exists: true } }` that empties `items` and returns the document with `returnDocument: "before"` — so the winner gets the contents and every concurrent caller gets `null` → "سبد خرید خالی است.". The old shape read the cart, worked, and cleared it at the very end; the window between those two spanned stock reservation and order insertion, so five parallel submits (a double-clicked pay button is enough) produced five orders, five invoices, and five stock deductions from one cart.

Because the cart leaves the user's hands at that moment, everything after the claim runs inside a `try` that calls `cartRepository.restoreItems(userId, claimedItems)` on any failure — otherwise a failed checkout would cost the user their cart as well as their order. `restoreItems` uses `$set`, not `$push`: pushing would duplicate a product row if the user added something during the failed attempt, breaking the one-row-per-product invariant. `orderService.create()` no longer calls `clearCart` at the end; the claim already did it.

`snapshotCartItems()`, which builds the ids to restore, drops any item whose `product` populated to `null` (its product was deleted) rather than trying to recover an id from it. Once populate has run, the original ObjectId is gone from the in-memory document, so there is nothing valid to put back for that item anyway — and writing `product: null` would violate `cartItemSchema`'s `required: true`, which `restoreItems`'s `findOneAndUpdate` would not catch since it does not run validators. The `restoreItems` call is wrapped in its own inner `try/catch` that only `console.error`s on failure: if the restore itself throws, that must never replace the original error being propagated to the caller.

The rest of it: it re-reads prices from the populated products via `effectivePrice()` rather than trusting the cart's stored `price`, takes `shippingCost` from `getShippingCost(subtotal)` in `src/utils/shipping.js` (150,000 flat, free from 5,000,000 up, inclusive; the single backend source for that policy, like `effectivePrice()` for prices, and mirrored by the frontend's `src/constants/shipping.js`, which `tests/shipping.test.js` flags when the numbers change), hardcodes `discount = 0`, snapshots title/image/price into `order.items` and the chosen address into `order.address`, reserves stock, creates the order, then empties the cart.

**There is no checkout controller or service.** `src/routes/checkout.routes.js` mounts `order.controller.js`'s `createOrder` directly, so `POST /api/checkout` is a pure alias of `POST /api/orders` — same validation, same handler, same response, byte for byte. The old `checkout.service.js` re-ran `orderService`'s own two checks (non-empty cart, address ownership) before delegating to it, which cost two extra queries and, worse, answered with different codes: `404` for an address that does not exist versus `403` for one that belongs to someone else. That difference is an oracle — it confirms which address ids are real. `orderService.create()` avoids it by resolving both cases through a single `findByIdAndUser` and returning one `400` with one message; keep it that way.

Unlike `loadCart`, `orderService.create()` deliberately **does not** prune an item whose product vanished — it throws a 400. The asymmetry is intentional: a read may quietly repair itself, but a money transaction must never silently change what the user is buying. The client is expected to re-read the cart (which self-heals) and let the user re-confirm.

**Stock is decremented at order time**, not at add-to-cart time. `productRepository.decreaseStock` does a conditional atomic update (`{ _id, stock: { $gte: qty } }` + `$inc: -qty`) and returns `null` when there isn't enough stock — the `stock >= qty` check lives inside the query, so there is no check-then-write race. `orderService.reserveStock()` reserves every item in parallel with `Promise.allSettled`, not `Promise.all` — a single item's query genuinely rejecting (a transient DB error, not just insufficient stock) must not short-circuit before the other parallel decrements are known, or whichever of them already succeeded would leak: decremented in the database but never released. If any item came back short on stock or its query rejected, `releaseStock()` hands back only the ones that actually succeeded; a rejected query re-throws that original error, and running out of stock throws a 400 naming the affected products. Local MongoDB runs standalone (no replica set), so **multi-document transactions are not available** — this compensation pattern is the substitute.

`PATCH /api/orders/:id/cancel` is the other side of it. `orderRepository.cancel` is a single `findOneAndUpdate` filtered on `{ _id, user, status: { $in: ["pending", "processing"] } }` — the status test lives inside the query, so of N concurrent cancels exactly one flips the document and the rest get `null`. That is what makes it safe for the winner, and only the winner, to call `releaseStock()`; a read-then-check would let every request see a cancellable order and inflate stock by a multiple. Anything else that cancels an order must go through the same query (`cancelMatching` in the repository) rather than setting `status` directly. `null` is disambiguated by `explainCancelFailure()`: 404 when the order is missing *or* belongs to someone else (one message either way, so order ids cannot be probed), 400 when already cancelled or past `processing`.

`PATCH /api/orders/:id/admin-cancel` lets an admin cancel any user's order, under the same `pending`/`processing` limit: a shipped order is not in the warehouse, so releasing its stock would be wrong (returns need their own flow). `cancel` and `cancelAsAdmin` are separate methods over the shared `cancelMatching`, not one method with an optional `userId`: a forgotten argument would silently drop the ownership check. Both release stock through `releaseCancelledStock()`, so a customer and an admin cancelling together still release it once.

`PATCH /:id/cancel` is registered **before** `GET /:id` in `order.routes.js`, matching the literal-before-`:id` rule the product routes follow.

`GET /api/orders/admin` lists every user's orders, newest first, for admins. It takes `status` (one of `ORDER_STATUSES` in `src/utils/orderStatus.js`, which the model's enum also uses), `page` and `limit` (default 20, capped at 60); invalid values fall back to the default, so an unknown `status` means no filter. It returns `{ success, count, total, page, pages, orders }`, like `GET /api/auth/users`. `user` is populated with `name phone` only: a bare `populate("user")` would put the password hash in the response. It is also registered before `GET /:id`.

`PATCH /api/orders/:id/status` lets an admin move an order one step along `pending → processing → shipped → delivered`. `REQUIRED_STATUS` in `src/utils/orderStatus.js` maps each target status to the one status the order must have now, so skipping and going back are impossible. That required status sits inside the `findOneAndUpdate` filter, as in `cancel`: when a customer cancels while an admin ships, exactly one wins, and a cancelled order (stock already released) never ships. `null` becomes a 404 or a 400 in `explainStatusFailure()`. `"cancelled"` is rejected by the schema on purpose, because cancelling must also release stock. The response is `{ success, message, order }`, like the other admin writes. Moving to `delivered` also sets `paymentStatus` to `paid` for cash orders, because cash on delivery is collected at the door. It happens in the same query (an update pipeline with `$cond` on `paymentMethod`, which Mongoose 9 only allows with `updatePipeline: true`), so an order can never be delivered but left unpaid by a failure between two writes. An `online` order keeps its own `paymentStatus`. Mongoose does not cast pipeline updates, so only pass values already validated.

Cancelling does not touch `paymentStatus`; the enum has no `refunded` state and there is no payment integration yet, so a paid order that is cancelled still reads `paid`.

### Addresses

`addressService` maintains the "exactly one default" invariant itself: the first address a user creates is forced `isDefault: true`, promoting an address calls `clearDefault(userId)` first, and deleting the default promotes the first of `findByUser(userId)` — that query sorts `{ isDefault: -1, createdAt: -1 }`, so the promoted one is the **newest** remaining address, not the oldest.

**Editing an address must never demote it.** `isDefault` in `addressSchema` deliberately has **no** `.default(false)`: with one, a `PUT` that simply omits the field is indistinguishable from an explicit `false`, so editing the default address (to fix a typo, say) silently stripped it and left the user with zero defaults. `addressService.update` therefore acts only on an explicit `isDefault: true`, and a plain edit leaves the field out of the write entirely. Writing back the value read a moment earlier is not harmless: it undoes a promotion that happened in between. The invariant is "exactly one", not "at most one", so the only way to change which address is default is to promote a different one.

**"At least one" is enforced by `ensureDefault()`.** No index can require a row to exist, so every operation that may leave a user without a default calls `ensureDefault(userId)` **after** its own write: deleting a default, adding a non-default address (the old default may have just been deleted), and a promotion whose target vanished after `clearDefault`. Calling it before the write would leave the same gap. It promotes the newest address, moves on to the next one if that was just deleted, and stops when the index says another address already became the default. `addressRepository.remove` checks ownership, deletes and returns the document in one query, so `isDefault` is the value at the moment of deletion. A process that dies between `clearDefault` and the next write can still leave no default; preventing that would need transactions.

**"At most one" is enforced by the database, not by service discipline.** `address.model.js` declares a partial unique index — `{ user: 1 }`, `unique`, `partialFilterExpression: { isDefault: true }` — so uniqueness applies only among a user's default addresses and any number of non-default ones is fine. Without it, `create`'s count-then-decide-then-write had a gap: five concurrent creates all saw "no default yet" and all made themselves default (measured: 3 defaults out of 5).

Both indexes sit on the key `{ user: 1 }`, so **both need explicit names** (`user_lookup`, `user_single_default`); MongoDB derives `user_1` for either and rejects the second with `IndexKeySpecsConflict`.

The index turns a lost race into an `11000`, which `addressService` translates rather than surfacing: `create` retries once with `isDefault: false` (the address should still be created — the user's input was fine), `ensureDefault` ignores it (someone else already became default, so nothing is missing), and `promoteToDefault` loops up to `PROMOTION_ATTEMPTS` times because clearing the others and setting this one are two writes that a rival can slip between. Exhausting the attempts throws a readable 409 instead of the generic "user تکراری است" the duplicate-key handler would produce. Editing an address that is *already* default skips the promotion path entirely — it already owns the index entry.

A `null` return from `addressRepository.update` itself (not a thrown `11000`) means something different from a lost promotion race: `update` filters only on `id`, and ownership was already checked earlier by `update()`'s own `findByIdAndUser` call, so `null` here means the address was deleted by a concurrent request in the gap between that check and this write. `promoteToDefault` disambiguates this as a 404 rather than retrying (retrying cannot help — the document is gone) or letting it fall through as a silent `200` with `data: null`.

`npm run fix:address-defaults` repairs both failure modes: zero defaults (promotes `findByUser(userId)[0]`, the same address the app would pick) and multiple defaults (keeps that same one, demotes the rest, printing exactly which). **Run it before deploying this version** — a partial unique index cannot be built over data that violates it, and Mongoose's `autoIndex` logs that failure rather than crashing, so the app would come up silently without the guarantee.

### Products

Query params accepted by `GET /api/products` (parsed in `product.service.js`): `brand`, `category` (comma-separated or repeated), `search`, `minPrice`/`maxPrice` (applied to the **effective** price via `$expr` + `$ifNull`), `discount=true`, `featured=true`, `sort=newest|price_asc|price_desc|rating`, `page`, `limit` (capped at 60). Anything invalid falls back to a default instead of erroring.

`price_asc`/`price_desc` sort by the **effective** price (`discountPrice ?? price`), the price the customer actually pays. That value is not stored, and `find().sort()` cannot sort by an expression, so `findSorted()` in `product.repository.js` runs those two sorts as an `aggregate` (`$match` → `$addFields` → `$sort` → `$skip` → `$limit` → `$project`), while `newest`/`rating` stay on the index-backed `find` path. Three details matter: `_id` is the second sort key, so equal prices keep a fixed order and pagination never repeats or skips a product; `allowDiskUse(true)` replaces the index the sort can no longer use; and the results go through `Product.hydrate()`, because `aggregate` returns plain objects and the JSON must match the `find` path exactly.

`slug` is `required` + `unique`, but only the seed script generates one (slugified title + random suffix), so any code path creating a product must supply a slug. `discountPrice` defaults to `null` and, when set, is the effective price everywhere — always via `effectivePrice()` from `src/utils/price.js`, never by re-inlining `discountPrice ?? price`. The seed script fabricates a 20% discount for products over 3,000,000.

`src/routes/product.routes.js` registers `/brands`, `/categories`, `/featured`, `/discounts`, `/newest` **before** `/:id` — keep new literal product routes above the `/:id` catch-all.

### Middleware stack

`app.js` order (order matters — Express runs them top to bottom): `helmet` → `cors` → `compression` → `express.json({ limit: "100kb" })` → `sanitizeBody` → `morgan` → `apiLimiter` on `/api` → routes → `notFoundHandler` → `errorHandler`.

`app.set("trust proxy", n)` runs before all of them, but **only when `TRUST_PROXY` is a positive number**. Off by default on purpose: behind a proxy the client IP lives in `X-Forwarded-For` and without this every user shares the proxy's IP, so `apiLimiter` throttles everyone together; but if the app is directly exposed and trusts that header anyway, a client can forge a fresh IP per request and bypass rate limiting entirely. Set it to the real number of hops at deploy time, not preemptively.

Rate limits live in `src/middlewares/rateLimit.middleware.js`: `apiLimiter` (300 per 15 min, all of `/api`) and `authLimiter` (10 failures per 15 min), applied per-route only to `POST /api/auth/register`, `POST /api/auth/login` and `PUT /api/auth/password` (there after `authMiddleware`, so an expired token does not use up attempts) — not to `GET /api/auth/profile`. Both reject via `next(new AppError(..., 429))` so 429s have the same body shape as every other error.

`authLimiter` counts in MongoDB (`RateLimit` model, one document per client key), because Vercel runs several instances and an in-memory counter gave each its own limit. `rateLimitRepository.increment` counts and starts a new window in one upsert; a TTL index deletes expired documents, but only about once a minute, so the queries compare `expiresAt` themselves. If the counter cannot be written, the request fails (500) rather than going through uncounted. `authLimiter` is an array of two middlewares: the limiter counts every attempt up front, so simultaneous guesses cannot pass the limit, and `refundSuccessfulAttempt` gives a successful one back before the response is sent. Do not replace the second one with `skipSuccessfulRequests`: that writes after the response, when Vercel may already have suspended the process, and successful logins would then lock users out. `apiLimiter` stays in memory on purpose: it would add a database write to every request, and it runs before `connectDB()`.

**Do not add `express-mongo-sanitize` or `hpp` — both were uninstalled because they are broken under Express 5.** `req.query` there is a getter with no setter and is recomputed on each access, so it is neither assignable nor mutable:

- `express-mongo-sanitize@2` assigns to `req.query` and throws `TypeError: Cannot set property query of #<IncomingMessage> which has only a getter` — every request 500s. Replaced by `src/middlewares/sanitize.middleware.js`, which strips keys matching `/^\$|\./` from `req.body` only.
- `hpp` silently does nothing to `req.query` (it returns 200 but duplicate params survive) — security theatre.

Query strings need no sanitizing anyway: Express 5's default query parser is `simple`, so `?a[$ne]=1` yields the literal key `"a[$ne]"`, never a nested object. Services still normalize query params defensively (see `toList` in `product.service.js` and the shared `toPositiveInt` in `src/utils/query.js`), which also neutralizes duplicate-param arrays.

Auth tokens are returned in the response body, not cookies.
