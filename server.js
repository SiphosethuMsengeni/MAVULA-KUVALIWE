import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { config } from "./src/server/config.js";
import { createApp } from "./src/server/app.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const app = createApp();
app.use(express.static(path.join(root, "dist")));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(root, "dist", "index.html"));
});

const server = app.listen(config.PORT, () => {
  console.log(`Mavula Kuvaliwe server listening on port ${config.PORT}`);
});

const close = async () => {
  server.close(async () => {
    if (app.locals.prisma) await app.locals.prisma.$disconnect();
  });
};

process.once("SIGINT", close);
process.once("SIGTERM", close);