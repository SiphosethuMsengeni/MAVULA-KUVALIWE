import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validate.js";
import { getCatalog } from "../controllers/catalog-controller.js";
import { getOrder, postOrder } from "../controllers/order-controller.js";
import { catalogQuerySchema } from "../validators/catalog.js";
import { createOrderSchema, trackOrderSchema } from "../validators/orders.js";
import { requireDatabase } from "../db.js";

export const apiRouter = Router();
export const legacyEnquiryRouter = Router();

apiRouter.get("/health", (req, res) => {
  res.json({ status: "ok", databaseConfigured: Boolean(req.app.locals.prisma) });
});
apiRouter.get("/catalog", validate(catalogQuerySchema, "query"), getCatalog);
apiRouter.post("/orders", validate(createOrderSchema), postOrder);
apiRouter.get("/orders/track", validate(trackOrderSchema, "query"), getOrder);

const enquirySchema = z.object({
  name: z.string().trim().min(1).max(100),
  contact: z.string().trim().min(1).max(100),
  message: z.string().trim().min(1).max(2000)
}).strict();

legacyEnquiryRouter.post("/enquiries", asyncHandler(async (req, res) => {
  const parsed = enquirySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ ok: false, message: "Please check your details and try again." });
  }
  await requireDatabase(req.app.locals.prisma).enquiry.create({ data: parsed.data });
  res.json({
    ok: true,
    message: "Your enquiry has been saved. Please call or text us if your matter is urgent."
  });
}));
