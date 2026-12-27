import { createHash, randomBytes } from "node:crypto";
import { requireDatabase } from "../db.js";
import { normalizePhone, phoneLookupVariants } from "../../shared/phone.js";

const makeOrderNumber = () => `MK-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(5).toString("hex").toUpperCase()}`;

const orderSummary = { orderNumber: true, status: true, total: true, createdAt: true };

// Fingerprint of what was ordered, built from the values as they are stored.
function fingerprint(input) {
  const content = [
    input.customerName,
    normalizePhone(input.customerPhone),
    input.customerEmail || "",
    input.fulfilment,
    input.fulfilment === "DELIVERY" ? input.deliveryAddress : "",
    input.notes || "",
    input.items.map(({ productId, quantity }) => `${productId}:${quantity}`).sort()
  ];
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}

async function findEarlierOrder(db, key, hash) {
  const earlier = await db.order.findUnique({
    where: { idempotencyKey: key },
    select: { ...orderSummary, idempotencyHash: true }
  });
  if (!earlier) return null;
  const { idempotencyHash, ...order } = earlier;
  if (idempotencyHash !== hash) {
    const error = new Error(`We already received order ${order.orderNumber} from this basket, with different details.`);
    error.status = 409;
    error.code = "ORDER_ALREADY_RECEIVED";
    throw error;
  }
  return order;
}

// Returns { order, replayed }. A repeated key never creates an order or takes stock again.
export async function createOrder(input, client) {
  const db = requireDatabase(client);
  const hash = fingerprint(input);
  const earlier = await findEarlierOrder(db, input.idempotencyKey, hash);
  if (earlier) return { order: earlier, replayed: true };

  try {
    return { order: await insertOrder(db, input, hash), replayed: false };
  } catch (error) {
    // A simultaneous request with the same key may have won: the unique constraint
    // (or the stock it just took) stops this one, and its transaction is rolled back.
    const winner = await findEarlierOrder(db, input.idempotencyKey, hash);
    if (winner) return { order: winner, replayed: true };
    throw error;
  }
}

function insertOrder(db, input, hash) {
  return db.$transaction(async (transaction) => {
    const requestedIds = [...new Set(input.items.map((item) => item.productId))];
    const products = await transaction.product.findMany({
      where: { id: { in: requestedIds } },
      select: { id: true, name: true, variant: true, price: true, available: true, stock: true }
    });
    const productsById = new Map(products.map((product) => [product.id, product]));
    const orderItems = input.items.map(({ productId, quantity }) => {
      const product = productsById.get(productId);
      if (!product || !product.available || product.price == null) {
        const error = new Error("One or more selected products are unavailable or need a confirmed price.");
        error.status = 409;
        error.code = "PRODUCT_UNAVAILABLE";
        throw error;
      }
      if (product.stock != null && product.stock < quantity) {
        const error = new Error(`${product.name} does not have enough stock for this quantity.`);
        error.status = 409;
        error.code = "INSUFFICIENT_STOCK";
        throw error;
      }
      return {
        productId: product.id,
        productName: product.name,
        productVariant: product.variant,
        quantity,
        unitPrice: product.price,
        lineTotal: product.price * quantity,
        stock: product.stock
      };
    });

    for (const item of orderItems) {
      if (item.stock != null) {
        const changed = await transaction.product.updateMany({
          where: { id: item.productId, available: true, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } }
        });
        if (changed.count !== 1) {
          const error = new Error("Stock changed while creating this order. Please review your basket.");
          error.status = 409;
          error.code = "STOCK_CHANGED";
          throw error;
        }
      }
    }

    const subtotal = orderItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const order = await transaction.order.create({
      data: {
        orderNumber: makeOrderNumber(),
        idempotencyKey: input.idempotencyKey,
        idempotencyHash: hash,
        customerName: input.customerName,
        customerPhone: normalizePhone(input.customerPhone),
        customerEmail: input.customerEmail || null,
        fulfilment: input.fulfilment,
        deliveryAddress: input.fulfilment === "DELIVERY" ? input.deliveryAddress : null,
        notes: input.notes || null,
        subtotal,
        total: subtotal,
        items: { create: orderItems.map(({ stock, ...item }) => item) }
      },
      select: orderSummary
    });

    return order;
  });
}

export async function trackOrder(input, client) {
  const db = requireDatabase(client);
  const order = await db.order.findFirst({
    where: {
      orderNumber: input.orderNumber,
      customerPhone: { in: phoneLookupVariants(input.phone) }
    },
    select: {
      orderNumber: true,
      status: true,
      total: true,
      createdAt: true,
      items: { select: { productName: true, productVariant: true, quantity: true } }
    }
  });
  if (!order) {
    const error = new Error("No order matched those details.");
    error.status = 404;
    error.code = "ORDER_NOT_FOUND";
    throw error;
  }
  return order;
}
