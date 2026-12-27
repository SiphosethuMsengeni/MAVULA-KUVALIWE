// One key per order attempt, so retries are recognised however much later they happen.
// It is replaced only after the server's confirmation has been shown, or when the customer
// asks for a separate new order. Only a random ID and a flag are stored, never customer details.
const STORAGE_KEY = "mavula-pending-order";
let memory = null; // used when the browser blocks storage

function randomUuid() {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function read() {
  try {
    const saved = JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY));
    if (saved?.key) return saved;
  } catch { /* storage blocked or unreadable */ }
  return memory;
}

function write(pending) {
  memory = pending;
  try {
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
  } catch { /* the in-memory copy still covers retries on this page */ }
}

export function pendingOrderKey() {
  const saved = read();
  if (saved) return saved.key;
  const key = randomUuid();
  write({ key, sent: false });
  return key;
}

// An order that may already have reached the server.
export const hasSentPendingOrder = () => Boolean(read()?.sent);
export const markPendingOrderSent = () => write({ key: pendingOrderKey(), sent: true });

export function clearPendingOrder() {
  memory = null;
  try {
    globalThis.localStorage.removeItem(STORAGE_KEY);
  } catch { /* nothing stored */ }
}
