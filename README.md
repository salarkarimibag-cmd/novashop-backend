# NovaShop Backend

[![Test](https://github.com/salarkarimibag-cmd/novashop-backend/actions/workflows/test.yml/badge.svg)](https://github.com/salarkarimibag-cmd/novashop-backend/actions/workflows/test.yml)

The REST API behind [NovaShop](https://github.com/salarkarimibag-cmd/novashop), an online store. It handles products, accounts, addresses, carts, orders and the admin panel.

- **Live API:** https://novashop-backend-seven.vercel.app ([products](https://novashop-backend-seven.vercel.app/api/products))
- **Live store:** https://novashop-chi.vercel.app

## Features

- **Products:** filtering, search, sorting and pagination
- **Accounts:** sign-up and login with a phone number and password, JWT authentication, and an admin role
- **Cart:** prices, stock limits and shipping cost are always calculated on the server
- **Orders:** placing, tracking and cancelling; stock is reserved when an order is placed and returned when it is cancelled
- **Admin:** manage products, users and orders
- **Concurrency:** carts, stock and orders change through atomic MongoDB updates, so double clicks and simultaneous requests cannot lose items, oversell stock or create duplicate orders
- **Security:** bcrypt password hashing, input validation, rate limiting, Helmet and CORS

Cash on delivery is the only payment method for now. There is no online payment gateway yet.

## Tech

Node.js, Express 5, MongoDB with Mongoose 9, Yup, JSON Web Tokens and bcrypt. Tests use Vitest and Supertest.

## Running locally

You need Node.js 22.12 or later and a MongoDB database, either local or on [MongoDB Atlas](https://www.mongodb.com/atlas).

1. Clone the project and install the dependencies:

   ```bash
   git clone https://github.com/salarkarimibag-cmd/novashop-backend.git
   cd novashop-backend
   npm install
   ```

2. Copy `.env.example` to `.env` and fill it in. These two values are required:

   ```bash
   MONGODB_URI=mongodb://127.0.0.1:27017/novashop
   JWT_SECRET=<a long random string>
   ```

   This command prints a suitable `JWT_SECRET`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. Add the sample products. **This deletes every product already in the database**, so only run it on a new or test database:

   ```bash
   npm run seed
   ```

4. Start the server:

   ```bash
   npm run dev
   ```

The API is now at http://localhost:5000. Open http://localhost:5000/health to check that it is connected to the database.

To use the admin endpoints, register an account and then make it an admin with its phone number:

```bash
npm run make:admin -- 09121234567
```

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Key that signs the login tokens; use at least 32 characters |
| `JWT_EXPIRES_IN` | No | How long a login lasts, such as `7d` or `1h`. Default: `7d` |
| `PORT` | No | Default: `5000` |
| `CORS_ORIGIN` | In production | Allowed frontend addresses, separated by commas. When empty, every origin is allowed |
| `TRUST_PROXY` | Behind a proxy | Number of proxies in front of the app, such as `1` on Vercel. Leave it empty when the app is directly exposed |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the server and restart it on every change |
| `npm start` | Start the server |
| `npm test` | Run all tests once |
| `npm run test:watch` | Run the tests again on every change |
| `npm run seed` | **Delete all products** and add the sample ones |
| `npm run products` | Print the products in the database |
| `npm run make:admin -- <phone>` | Make an existing user an admin |

## API

Access levels: **Public** needs no login, **User** needs a token, and **Admin** needs the token of an admin.

Send the token from register or login in this header:

```
Authorization: Bearer <token>
```

### Authentication and users

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create an account (`name`, `phone`, `password`) |
| POST | `/api/auth/login` | Public | Log in (`phone`, `password`) |
| GET | `/api/auth/profile` | User | Get your profile |
| PUT | `/api/auth/profile` | User | Change your `name` and `phone` |
| PUT | `/api/auth/password` | User | Change your password (`currentPassword`, `newPassword`), end your other sessions and get a new token |
| GET | `/api/auth/users` | Admin | List users (`page`, `limit`) |
| PATCH | `/api/auth/users/:id/status` | Admin | Activate or deactivate a user (`isActive`) |
| PATCH | `/api/auth/users/:id/role` | Admin | Set a user's `role` to `user` or `admin` |
| POST | `/api/auth/users/:id/temporary-password` | Admin | Give a user a new random password, returned once, and end their sessions |

### Products

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/products` | Public | List products, with the filters below |
| GET | `/api/products/brands` | Public | List all brands |
| GET | `/api/products/categories` | Public | List all categories |
| GET | `/api/products/featured` | Public | Up to 8 featured products |
| GET | `/api/products/discounts` | Public | Up to 8 discounted products |
| GET | `/api/products/newest` | Public | The 8 newest products |
| GET | `/api/products/:id` | Public | Get one product |
| POST | `/api/products` | Admin | Create a product |
| PUT | `/api/products/:id` | Admin | Replace a product's details |
| DELETE | `/api/products/:id` | Admin | Delete a product |

Query parameters for `GET /api/products`:

| Parameter | Description |
|---|---|
| `brand`, `category` | One or more values, separated by commas |
| `search` | Text to find in the title, brand or category |
| `minPrice`, `maxPrice` | Price range, after any discount |
| `discount=true` | Only discounted products |
| `featured=true` | Only featured products |
| `sort` | `newest` (default), `price_asc`, `price_desc` or `rating` |
| `page`, `limit` | Page number and page size. Default: 12 per page, at most 60 |

For example, `/api/products?brand=Nike,Adidas&sort=price_asc&page=2`.

### Addresses

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/addresses` | User | List your addresses |
| GET | `/api/addresses/:id` | User | Get one address |
| POST | `/api/addresses` | User | Add an address |
| PUT | `/api/addresses/:id` | User | Edit an address |
| DELETE | `/api/addresses/:id` | User | Delete an address |

An address has `fullName`, `phone`, `province`, `city`, `street`, `plaque`, `postalCode`, and optionally `unit` and `isDefault`.

### Cart

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/cart` | User | Get your cart, with the shipping cost and total |
| GET | `/api/cart/count` | User | Get the number of items |
| POST | `/api/cart/add` | User | Add a product (`productId`, optional `quantity`) |
| PATCH | `/api/cart/increase/:productId` | User | Add one |
| PATCH | `/api/cart/decrease/:productId` | User | Remove one |
| DELETE | `/api/cart/clear` | User | Empty the cart |
| DELETE | `/api/cart/:productId` | User | Remove a product |

### Orders

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/api/orders` | User | Order everything in the cart (`addressId`) |
| POST | `/api/checkout` | User | Same as `POST /api/orders` |
| GET | `/api/orders` | User | List your orders |
| GET | `/api/orders/:id` | User | Get one of your orders |
| PATCH | `/api/orders/:id/cancel` | User | Cancel your order before it is shipped |
| GET | `/api/orders/admin` | Admin | List all orders (`status`, `page`, `limit`) |
| PATCH | `/api/orders/:id/status` | Admin | Move an order to its next `status` |
| PATCH | `/api/orders/:id/admin-cancel` | Admin | Cancel any order before it is shipped |

An order moves one step at a time: `pending` → `processing` → `shipped` → `delivered`. It can be cancelled while it is `pending` or `processing`. A cash order is marked as paid when it is delivered.

### Errors

Every error has the same shape. The messages are in Persian, and `details` is only there when the input is invalid:

```json
{
  "success": false,
  "message": "اطلاعات ارسالی معتبر نیست",
  "details": ["شناسه محصول نامعتبر است"]
}
```

| Status | Meaning |
|---|---|
| 400 | Invalid input, or an action that is not allowed right now |
| 401 | Missing or invalid token, or wrong login details |
| 403 | No permission, or a deactivated account |
| 404 | Not found |
| 409 | Conflict, such as a phone number that is already registered |
| 429 | Too many requests |

Each IP address can send 300 requests every 15 minutes, and 10 failed attempts to register or log in.

## Project structure

```
src/
  routes/        paths, access checks and validation
  controllers/   read the request and send the response
  services/      business rules
  repositories/  database queries
  models/        Mongoose schemas
  middlewares/   authentication, validation, rate limits and errors
  validations/   Yup schemas
  utils/         shared helpers, such as prices and shipping
  scripts/       command-line tools
  data/          sample products
tests/           API tests
```

A request goes through the layers in order: `routes → controllers → services → repositories → models`. [CLAUDE.md](CLAUDE.md) explains the design decisions in detail.

## Tests

```bash
npm test
```

The tests use a temporary in-memory MongoDB, so they need no `.env` file and never touch your real database. The first run downloads MongoDB. GitHub Actions runs them on every pull request and every push to `main`.
