const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export async function apiRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers
      }
    });
  } catch {
    throw new Error("We couldn't connect to the store service. Please try again or contact the business on WhatsApp.");
  }
  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json") ? await response.json() : null;

  if (!response.ok) {
    throw new Error(body?.error?.message || "The service is temporarily unavailable. Please try again or contact us on WhatsApp.");
  }
  if (!body) {
    throw new Error("The service returned an unexpected response. Please try again.");
  }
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
