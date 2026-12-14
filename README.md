# Mavula Kuvalive Catalogue

A responsive React storefront and product catalogue for Mavula Kuvalive. Customers can browse and search products, filter by collection, build a basket, and prepare an order for WhatsApp. The store dashboard supports editing products and collections in the current browser.

## Run locally

1. Install Node.js LTS.
2. In this directory, run `npm install`.
3. Start the development server with `npm run dev`, then open http://localhost:5173.

To run the production build locally, use `npm run build` followed by `npm start`, then open http://localhost:3000.

## Catalogue and store management

- `src/data/catalog.js` contains the initial products, advertised prices, categories and business contact settings.
- Visit `/catalog` to browse, search, filter and view product details.
- Visit `/admin` to add or edit products, upload a product photo, change prices and availability, feature products, and add or remove collections.
- The product catalogue, collections and basket are saved to this browser's local storage. Admin changes are not shared across browsers or devices.
- Items without a clear price are marked for owner confirmation and cannot be added to the basket. Empty categories are shown for future owner updates.
- Where product photos were not supplied, the site uses branded illustration placeholders. Replace them with actual product photos from the store dashboard.

## WhatsApp ordering

The order button prepares a WhatsApp message addressed to `078 940 5925`, including item names, quantities, total, customer contact, and delivery or collection details. Delivery availability and any extra charges should be confirmed directly with the business.

## Before production use

The admin page is a local demo tool with no authentication, backend database, or shared storage. Do not expose it as a production admin dashboard until authentication and a persistent database are added. Product availability and prices should be verified with the business. The existing Express enquiry endpoint remains available for future integration.
