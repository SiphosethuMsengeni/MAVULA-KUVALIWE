import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { config } from "./config.js";

const adapter = config.DATABASE_URL
  ? new PrismaPg({ connectionString: config.DATABASE_URL })
  : null;

export const prisma = adapter ? new PrismaClient({ adapter }) : null;

export function requireDatabase(client = prisma) {
  if (!client) {
    const error = new Error("The PostgreSQL database is not configured.");
    error.status = 503;
    error.code = "DATABASE_UNAVAILABLE";
    throw error;
  }
  return client;
}
