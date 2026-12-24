// One key per order attempt, kept until the server confirms it, so retries (even after a
// reload) are recognised. Only a random ID is stored, never customer details.
const STORAGE_KEY = "mavula-pending-order";
const LIFETIME_MS = 24 * 60 * 60 * 1000;
let memory = null; // used when the browser blocks storage

function randomUuid() {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function pendingOrderKey(now = Date.now()) {
  let saved = memory;
  try {
    saved = JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY)) || memory;
  } catch { /* storage blocked or unreadable */ }
  if (saved?.key && now - saved.createdAt < LIFETIME_MS) return saved.key;
  memory = { key: randomUuid(), createdAt: now };
  try {
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
  } catch { /* the in-memory copy still covers retries on this page */ }
  return memory.key;
}

export function clearPendingOrder() {
  memory = null;
  try {
    globalThis.localStorage.removeItem(STORAGE_KEY);
  } catch { /* nothing stored */ }
}
