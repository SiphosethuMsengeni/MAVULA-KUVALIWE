// Phone number rules shared by the storefront and the API.
// South African numbers are stored as 27XXXXXXXXX; other countries need a leading + or 00.
const ALLOWED_CHARACTERS = /^\+?[0-9\s().-]+$/;

export function normalizePhone(value) {
  const input = String(value ?? "").trim();
  if (!ALLOWED_CHARACTERS.test(input)) return null;

  let digits = input.replace(/\D/g, "");
  let international = input.startsWith("+");
  if (!international && digits.startsWith("00")) {
    digits = digits.slice(2);
    international = true;
  }

  if (digits.startsWith("27") && (international || digits.length >= 11)) {
    const national = digits.slice(2).replace(/^0/, "");
    return /^[1-8]\d{8}$/.test(national) ? `27${national}` : null;
  }
  if (international) return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
  return /^0[1-8]\d{8}$/.test(digits) ? `27${digits.slice(1)}` : null;
}

// Orders saved before normalisation hold the digits exactly as typed, so tracking
// has to match every way the same number could have been stored.
export function phoneLookupVariants(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  const variants = new Set(digits ? [digits] : []);
  const normalized = normalizePhone(value);
  if (normalized) {
    variants.add(normalized);
    variants.add(`00${normalized}`);
    if (normalized.startsWith("27")) {
      const national = normalized.slice(2);
      variants.add(`0${national}`);
      variants.add(`270${national}`);
      variants.add(`00270${national}`);
    }
  }
  return [...variants];
}
