// Text and decisions for the order flow, kept separate from React so they can be tested.
import { normalizePhone } from "./phone.js";

const OUTAGE_STATUSES = new Set([408, 429, 500, 502, 503, 504, 520, 521, 522, 523, 524]);

// Sorts a failed API call into:
//   "outage"     the service exists but cannot answer now
//   "missing"    there is no order service at this address (not deployed or misrouted)
//   "rejected"   the service answered and refused: invalid, sold out, not found
//   "unexpected" anything else
export function classifyApiError(error) {
  const status = error?.status;
  if (status === undefined) return "unexpected";
  if (status === 0 || OUTAGE_STATUSES.has(status)) return "outage";
  if (error.code === "NOT_FOUND" || (!error.code && (status === 404 || status === 405 || (status >= 200 && status < 300)))) return "missing";
  if (error.code && status >= 400 && status < 500) return "rejected";
  return "unexpected";
}

// WhatsApp takes over only when the order service cannot be used at all.
export const allowsWhatsAppFallback = (error) => ["outage", "missing"].includes(classifyApiError(error));

// Checks made in the browser, so they still apply when the server cannot be reached.
// checkAvailability is off when an earlier attempt may have been saved: that order can
// itself have taken the last stock, so only the server can tell.
export function findOrderProblem(items, customer, { checkAvailability = true } = {}) {
  if (customer.name.trim().length < 2 || customer.name.trim().length > 100) return "Please enter your full name (up to 100 characters).";
  if (!normalizePhone(customer.phone) || customer.phone.trim().length > 25) return "Please enter a valid WhatsApp number, for example 082 123 4567 or +27 82 123 4567.";
  if (customer.fulfilment === "Delivery" && !customer.address.trim()) return "Please enter a delivery address.";
  if (customer.address.length > 500 || customer.notes.length > 500) return "Please keep the address and instructions under 500 characters each.";
  if (!items.length || items.length > 30) return "An order can hold between 1 and 30 different products.";
  for (const { product, quantity } of items) {
    if (quantity > 50) return `You can order up to 50 of ${product.name}.`;
    if (!checkAvailability) continue;
    if (!product.available || product.price == null) return `${product.name} is not available to order. Please remove it from your basket.`;
    if (product.stock != null && quantity > product.stock) return `${product.name} does not have enough stock for this quantity.`;
  }
  return null;
}

export function buildOrderMessage({ businessName, orderNumber, items, total, customer }) {
  const lines = items.map(({ product, quantity }) => {
    const variant = product.variant ? ` (${product.variant})` : "";
    const price = product.price == null ? "price to confirm" : `R ${product.price} each`;
    return `• ${product.name}${variant} × ${quantity} (${price})`;
  });
  const heading = orderNumber
    ? `Hello ${businessName}, I submitted order request ${orderNumber}:`
    : `Hello ${businessName}, I would like to order. The website could not confirm that my order was saved:`;
  const details = [
    orderNumber ? `Total: R ${total}` : `Estimated total: R ${total} (please confirm)`,
    `Name: ${customer.name}`,
    `Customer WhatsApp: ${customer.phone}`,
    `Preference: ${customer.fulfilment}`,
    customer.fulfilment === "Delivery" ? `Address: ${customer.address}` : "",
    customer.notes ? `Instructions: ${customer.notes}` : ""
  ].filter(Boolean);
  return [heading, "", ...lines, "", ...details].join("\n");
}

export const whatsappUrl = (number, message) => `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

const STATUS_LABELS = {
  PENDING: "Awaiting confirmation",
  CONFIRMED: "Confirmed",
  READY: "Ready",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled"
};
export const statusLabel = (status) => STATUS_LABELS[status] || status;
