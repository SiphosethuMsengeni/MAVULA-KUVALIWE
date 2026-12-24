const apiBaseUrl = (import.meta.env?.VITE_API_BASE_URL || "").replace(/\/$/, "");
const REQUEST_TIMEOUT_MS = 15000;

export class ApiError extends Error {
  constructor(message, { status = 0, code = null, details = [] } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const UNAVAILABLE = "The store service is not responding right now.";

export async function apiRequest(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  let body = null;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers
      }
    });
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) body = await response.json();
  } catch {
    throw new ApiError(UNAVAILABLE);
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const { code, message, details } = body?.error || {};
    throw new ApiError(message || UNAVAILABLE, { status: response.status, code, details });
  }
  if (!body) throw new ApiError(UNAVAILABLE, { status: response.status });
  return body;
}

export async function fetchCatalog() {
  const pageSize = 60;
  const firstPage = await apiRequest(`/api/v1/catalog?page=1&pageSize=${pageSize}`);
  const products = [...firstPage.products];
  const pageCount = Math.ceil(firstPage.pagination.total / pageSize);

  for (let page = 2; page <= pageCount; page += 1) {
    const result = await apiRequest(`/api/v1/catalog?page=${page}&pageSize=${pageSize}`);
    products.push(...result.products);
  }

  return {
    products: products.map((item) => ({
      ...item,
      category: item.categoryId,
      image: item.image || "",
      available: item.available && (item.stock == null || item.stock > 0)
    })),
    categories: firstPage.categories
  };
}
