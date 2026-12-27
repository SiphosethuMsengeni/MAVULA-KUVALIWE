import { asyncHandler } from "../middleware/async-handler.js";
import { createOrder, trackOrder } from "../services/order-service.js";

export const postOrder = asyncHandler(async (req, res) => {
  const { order, replayed } = await createOrder(req.body, req.app.locals.prisma);
  res.status(replayed ? 200 : 201).json({
    order,
    replayed,
    message: "Your order request is recorded. The business must confirm availability and fulfilment; no payment has been taken."
  });
});

export const getOrder = asyncHandler(async (req, res) => {
  res.json(await trackOrder(req.query, req.app.locals.prisma));
});
