import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { initialCategories, seedProducts } from "../src/data/catalog.js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to seed the catalogue.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString })
});

try {
  for (const category of initialCategories) {
    await prisma.category.upsert({
      where: { id: category.id },
      create: category,
      update: {}
    });
  }

  for (const product of seedProducts) {
    await prisma.product.upsert({
      where: { id: product.id },
      create: {
        id: product.id,
        slug: product.id,
        name: product.name,
        variant: product.variant || null,
        categoryId: product.category,
        price: product.price,
        priceNote: product.priceNote || null,
        description: product.description,
        image: product.image || null,
        available: Boolean(product.available),
        featured: Boolean(product.featured),
        type: product.type || "product"
      },
      update: {}
    });
  }

  console.log(`Seeded ${initialCategories.length} categories and ${seedProducts.length} products without overwriting existing records.`);
} finally {
  await prisma.$disconnect();
}
