# NovaShop Backend

Backend API for NovaShop built with:

- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT Authentication
- bcrypt
- Yup Validation

## Installation

```bash
npm install
```

## Environment Variables

Create a `.env` file based on `.env.example`.

## Run Development Server

```bash
npm run dev
```

## API

### Authentication

- POST /api/auth/register
- POST /api/auth/login
- GET /api/auth/profile

### Products

- GET /api/products
- GET /api/products/:id
