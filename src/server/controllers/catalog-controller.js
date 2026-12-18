import { asyncHandler } from "../middleware/async-handler.js";
import { listCatalog } from "../services/catalog-service.js";

export const getCatalog = asyncHandler(async (req, res) => {
  res.json(await listCatalog(req.query, req.app.locals.prisma));
});
