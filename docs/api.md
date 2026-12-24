# REST API

The Express API is mounted at `/api/v1`. JSON errors use `{ "error": { "code": "...", "message": "..." } }`.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/health` | Reports API status and whether a database URL is configured |
| GET | `/api/v1/catalog` | Lists paginated products and categories |
| POST | `/api/v1/orders` | Creates a pending guest order in a PostgreSQL transaction |
| GET | `/api/v1/orders/track?orderNumber=...&phone=...` | Returns limited order status after matching the customer's phone |
| POST | `/api/enquiries` | Legacy-compatible enquiry endpoint; now persists to PostgreSQL |

### Catalogue query parameters

`q` searches product names, variants, and verified descriptions; `category` filters by category ID; `sort` accepts `featured`, `price_asc`, or `price_desc`; `page` starts at 1; `pageSize` is 1–60. Products with no confirmed price are sorted after priced products.

### Guest order request

```json
{
  "idempotencyKey": "3f2b8c1e-9d4a-4f6b-8a27-5c0e1d9b7a42",
  "customerName": "Customer name",
  "customerPhone": "+27 00 000 0000",
  "customerEmail": "",
  "fulfilment": "COLLECTION",
  "items": [{ "productId": "three-in-one", "quantity": 1 }],
  "privacyConsent": true
}
```

`idempotencyKey` is a required UUID, one per order attempt. Repeating a request with the same key and content returns the original order with status `200` and `"replayed": true`, and takes no further stock; a new order returns `201` and `"replayed": false`. Keys do not expire. The same key with different content returns `409 ORDER_ALREADY_RECEIVED`. A unique database constraint enforces this.

`fulfilment` is `COLLECTION` or `DELIVERY`; delivery requires `deliveryAddress`. The server validates product availability and price, recalculates totals from PostgreSQL, reserves explicitly tracked stock, and returns a server-generated order number with status `PENDING`. That response means only that the request was recorded; it does not mean the business confirmed fulfilment or received payment. No payment details are accepted or stored.

Checkout and tracking validate phone numbers with the same rules (`src/shared/phone.js`).

Tracking requires both the order number and the phone used at checkout. The API does not expose customer addresses or notes in the tracking response.

## Local API development

Copy `.env.example` to `.env`, set `DATABASE_URL` to a PostgreSQL database, then run:

```sh
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
npm run dev:api
```

In another terminal, run `npm run dev`. Vite proxies `/api` to the Express process on port 3000.

The admin UI and admin API are not implemented yet; `/admin` is intentionally a notice-only page, with no product or category mutation controls. Do not expose browser-only editing as a production admin workflow.
