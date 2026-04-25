import { env } from "@my-better-t-app/env/server";
import { db, chunks } from "@my-better-t-app/db";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const app = new Hono();

app.use(logger());
app.use(
  "/*",
  cors({
    origin: env.CORS_ORIGIN,
    allowMethods: ["GET", "POST", "OPTIONS"],
  }),
);

app.get("/", (c) => {
  return c.text("OK");
});

app.post("/api/chunks/upload", async (c) => {
  try {
    const body = (await c.req.json()) as unknown;
    if (!body || typeof body !== "object") {
      return c.json({ success: false, error: "Invalid JSON body" }, 400);
    }

    const { chunkId, data } = body as { chunkId?: unknown; data?: unknown };

    if (typeof chunkId !== "string" || chunkId.trim().length === 0) {
      return c.json({ success: false, error: "chunkId is required" }, 400);
    }
    if (typeof data !== "string") {
      return c.json({ success: false, error: "data must be a string" }, 400);
    }

    // Prevent path traversal and unexpected filenames
    if (!/^[a-zA-Z0-9._-]+$/.test(chunkId)) {
      return c.json({ success: false, error: "chunkId contains invalid characters" }, 400);
    }

    const bucketDir = path.resolve(process.cwd(), "bucket");
    await mkdir(bucketDir, { recursive: true });

    const filePath = path.join(bucketDir, `${chunkId}.txt`);
    await writeFile(filePath, data, "utf8");

    await db
      .insert(chunks)
      .values({ chunkId, status: "uploaded" })
      .onConflictDoNothing({ target: chunks.chunkId });

    return c.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return c.json({ success: false, error: message }, 500);
  }
});

export default app;
