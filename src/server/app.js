import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { errorHandler } from "./middleware/error-handler.js";
import { apiRouter, legacyEnquiryRouter } from "./routes/api.js";

export function createApp({ database = prisma } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.locals.prisma = database;
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        frameAncestors: ["'self'"],
        frameSrc: ["'self'", "https://www.google.com", "https://maps.google.com"],
        imgSrc: ["'self'", "data:", "https:"],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"]
      }
    }
  }));
  app.use(cors({
    origin: config.FRONTEND_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"]
  }));
  app.use(express.json({ limit: "50kb" }));
  app.use("/api", rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: { code: "RATE_LIMITED", message: "Too many requests. Please wait a few minutes and try again." } }
  }));
  app.use("/api", legacyEnquiryRouter);
  app.use("/api/v1", apiRouter);
  app.use("/api", (req, res) => res.status(404).json({
    error: { code: "NOT_FOUND", message: "API endpoint not found." }
  }));
  app.use(errorHandler);
  return app;
}
