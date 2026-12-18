import { z } from "zod";

const configSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().url().optional(),
  FRONTEND_ORIGIN: z.string().url().default("http://localhost:5173"),
  BUSINESS_WHATSAPP: z.string().regex(/^\d{8,15}$/).default("27789405925")
});

export const config = configSchema.parse(process.env);
