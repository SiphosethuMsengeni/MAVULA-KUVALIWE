import { requireDatabase } from "../db.js";

const productSelection = {
  id: true,
  slug: true,
  name: true,
  variant: true,
  categoryId: true,
  price: true,
  priceNote: true,
  description: true,
  image: true,
  images: true,
  available: true,
  featured: true,
  stock: true,
  type: true
};

export async function listCatalog(query, client) {
  const db = requireDatabase(client);
  const where = {
    ...(query.category ? { categoryId: query.category } : {}),
    ...(query.q ? {
      OR: [
        { name: { contains: query.q, mode: "insensitive" } },
        { variant: { contains: query.q, mode: "insensitive" } },
        { description: { contains: query.q, mode: "insensitive" } }
      ]
    } : {})
  };
  const orderBy = query.sort === "price_asc"
    ? [{ price: { sort: "asc", nulls: "last" } }, { name: "asc" }]
    : query.sort === "price_desc"
      ? [{ price: { sort: "desc", nulls: "last" } }, { name: "asc" }]
      : [{ featured: "desc" }, { name: "asc" }];

  const [products, total, categories] = await Promise.all([
    db.product.findMany({
      where,
      select: { ...productSelection, category: { select: { id: true, name: true, icon: true } } },
      orderBy,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize
    }),
    db.product.count({ where }),
    db.category.findMany({ orderBy: { name: "asc" } })
  ]);

  return { products, categories, pagination: { page: query.page, pageSize: query.pageSize, total } };
}
