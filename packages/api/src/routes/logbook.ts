import { Hono } from "hono";
import { eq, desc, sql } from "drizzle-orm";
import { logbookEntries } from "@logbook/shared";
import type { Env } from "../types";
import { requireAuth } from "../middleware";
import { dbMiddleware } from "../db-middleware";
import { sendLogbookWebhook } from "../discord-webhook";
import { paginateArray } from "../pagination";

export const logbookRoutes = new Hono<Env>();
logbookRoutes.use("*", dbMiddleware);

logbookRoutes.get("/", requireAuth, async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const entries = await db.select().from(logbookEntries)
    .where(eq(logbookEntries.siswaId, user.id))
    .orderBy(desc(logbookEntries.createdAt));
  const page = paginateArray(entries, {
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
  });
  return c.json({ entries: page.items, page: page.page, pageSize: page.pageSize, total: page.total, totalPages: page.totalPages });
});

logbookRoutes.post("/", requireAuth, async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const body = await c.req.json();
  if (!body.kegiatan) return c.json({ error: "Kegiatan wajib diisi" }, 400);
  const [entry] = await db.insert(logbookEntries).values({
    siswaId: user.id,
    tanggal: body.tanggal || new Date().toISOString().slice(0, 10),
    jamMulai: body.jamMulai || null,
    jamSelesai: body.jamSelesai || null,
    kegiatan: body.kegiatan,
    kendala: body.kendala || null,
    solusi: body.solusi || null,
    output: body.output || null,
  }).returning();

  c.executionCtx.waitUntil(
    sendLogbookWebhook(user, entry).catch((error) => {
      console.error("Failed to send logbook Discord webhook", error);
    }),
  );

  return c.json({ entry }, 201);
});
