# Mavula Kuvaliwe

Responsive React storefront for the Mavula Kuvaliwe botanical wellness business, with an Express REST API and a PostgreSQL/Prisma persistence layer.

## Current functionality

- Browse, search, and sort the supplied catalogue; products with unconfirmed prices cannot be ordered.
- Persistent browser cart and responsive product/category pages.
- Server-validated guest order requests, server-calculated totals, stock checks, privacy-consent capture, WhatsApp follow-up, and phone-verified order tracking.
- Existing enquiry endpoint retained and persisted to PostgreSQL.
- Privacy and terms pages, security headers, API rate limiting, schema validation, and catalogue/order tests.
- `/admin` is intentionally disabled until secure, database-backed administration is complete. There is no customer account, payment processing, or AI shopping assistant yet.

See [docs/api.md](./docs/api.md) for API details.

## Requirements and local setup

- Node.js 20.19 or newer
- PostgreSQL 14 or newer

```powershell
npm install
Copy-Item .env.example .env
```

Set `DATABASE_URL` in `.env` to a PostgreSQL connection string before running migrations or the API. Configure `FRONTEND_ORIGIN` to the frontend origin. Keep all secrets server-side; never use a `VITE_` prefix for secrets.

Initialize the database and catalogue:

```powershell
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
```

Run the API and frontend in separate terminals:

```powershell
npm run dev:api
npm run dev
```

The Vite server proxies `/api` to `http://localhost:3000`. To run the production server locally, build the frontend and start Express:

```powershell
npm run build
npm start
```

When updating an existing database, back it up and run `npx prisma migrate deploy` **before** starting the new server code. Never use `migrate dev` against production.

To run the database tests, point `TEST_DATABASE_URL` at a disposable local database with migrations applied, then run `npm test`.

## Catalogue source and data

- `src/data/catalog.js` holds the business-provided starter catalogue, category grouping, contact information, and source-listed variants. Unclear prices remain unpriced and flagged for confirmation; do not infer price, product benefits, or ingredients.
- `prisma/seed.js` inserts the starter catalogue without overwriting existing database records. It does not delete database products.
- Product imagery supplied with the repository remains under `public/images/`. Illustrations are used where the business has not supplied a product photo.
- The database is the source of truth for catalogue/order API operations. Without a configured database, the storefront shows the starter list with an API warning and cannot record orders.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Vite development server |
| `npm run dev:api` | Express API with Node watch mode |
| `npm run build` | Production frontend build |
| `npm start` | Express server and built frontend |
| `npm test` | API validation and order-service tests |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:migrate -- --name <name>` | Apply a development migration |
| `npm run db:seed` | Insert starter categories/products without overwriting |

## Deployment status

The frontend is compatible with Vercel. The Express API must run on a Node.js host, with a managed PostgreSQL database accessible to it; configure the frontend API URL and backend CORS origin for the deployed domains. Apply migrations and seed the catalogue before enabling order submissions. `.env.example` contains placeholders only.

No live database, admin credentials, AI key, cloud image storage, payment provider, or production API host is configured by this repository yet. Do not treat an order request as accepted for fulfilment or as paid until the business confirms it.
