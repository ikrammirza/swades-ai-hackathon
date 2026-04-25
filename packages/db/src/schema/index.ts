import { pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const chunks = pgTable(
  "chunks",
  {
    id: serial("id").primaryKey(),
    chunkId: text("chunk_id").notNull(),
    status: text("status").notNull().default("uploaded"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    chunkIdUnique: uniqueIndex("chunks_chunk_id_unique").on(t.chunkId),
  }),
);

