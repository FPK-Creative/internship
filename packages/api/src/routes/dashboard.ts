import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { logbookEntries, internships } from "@logbook/shared";
import type { Env } from "../types";
import { requireAuth, requireRole } from "../middleware";
import { dbMiddleware } from "../db-middleware";

export const dashboardRoutes = new Hono<Env>();
dashboardRoutes.use("*", dbMiddleware);

dashboardRoutes.get("/", requireAuth, requireRole("siswa"), async (c) => {
  const db = c.get("db");
  const user = c.get("user");

  const [internship] = await db.select().from(internships)
    .where(eq(internships.siswaId, user.id));

  const entries = await db.select().from(logbookEntries)
    .where(eq(logbookEntries.siswaId, user.id));

  const targetJam = internship?.targetJam ?? 520;
  let totalJam = 0;
  for (const e of entries) {
    if (e.jamMulai && e.jamSelesai) {
      const [h1, m1] = e.jamMulai.split(":").map(Number);
      const [h2, m2] = e.jamSelesai.split(":").map(Number);
      totalJam += (h2 * 60 + m2 - h1 * 60 - m1) / 60;
    }
  }

  const now = new Date();
  const bulanIni = entries.filter(e => {
    const d = new Date(e.tanggal + "T00:00:00");
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });

  return c.json({
    totalJam: Math.round(totalJam),
    targetJam,
    hariKe: entries.length,
    totalHari: entries.length,
    hariHadirBulanIni: bulanIni.length,
    recentEntries: entries.slice(-5).reverse(),
  });
});
