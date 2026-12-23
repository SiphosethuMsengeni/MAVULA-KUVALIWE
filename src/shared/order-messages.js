// Text and decisions for the order flow, kept separate from React so they can be tested.

// True when the store service could not handle the order, as opposed to rejecting it
// for a reason the customer can fix (bad details, sold out).
export function isServiceUnavailable(error) {
  const status = error?.status ?? 0;
  return status === 0 || status === 429 || status >= 500 || !error?.code || error.code === "NOT_FOUND";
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
