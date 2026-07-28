import { Hono } from "hono";
import { asc, desc, eq } from "drizzle-orm";
import {
  attendance,
  internships,
  offices,
  type AttendancePageData,
  type AttendanceRecord,
  type AttendanceSubmitInput,
  type AttendanceType,
  type StudentAttendanceRecord,
} from "@logbook/shared";
import type { Env, Database } from "../types";
import { dbMiddleware } from "../db-middleware";
import { requireAuth, requireRole } from "../middleware";
import { sendAttendanceWebhook } from "../discord-webhook";
import { paginateArray } from "../pagination";

export const attendanceRoutes = new Hono<Env>();

attendanceRoutes.use("*", dbMiddleware);
attendanceRoutes.use("*", requireAuth, requireRole("siswa"));

function toLocalDateString(value: number | Date) {
  const date = typeof value === "number" ? new Date(value) : value;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

async function resolveOffice(db: Database, siswaId: number) {
  const [internship] = await db.select().from(internships).where(eq(internships.siswaId, siswaId));

  if (internship?.officeId) {
    const [linkedOffice] = await db.select().from(offices).where(eq(offices.id, internship.officeId));
    if (linkedOffice) return linkedOffice;
  }

  const [fallbackOffice] = await db.select().from(offices).orderBy(asc(offices.id));
  return fallbackOffice ?? null;
}

async function getStudentAttendance(db: Database, siswaId: number) {
  const items = await db.select().from(attendance)
    .where(eq(attendance.siswaId, siswaId))
    .orderBy(desc(attendance.waktu));
  return items;
}

async function buildAttendancePage(
  db: Database,
  siswaId: number,
  query: { page?: string | null; pageSize?: string | null },
): Promise<AttendancePageData | null> {
  const office = await resolveOffice(db, siswaId);
  if (!office) return null;

  const items = await getStudentAttendance(db, siswaId);
  const page = paginateArray(items, query);
  const recentAttendance: StudentAttendanceRecord[] = page.items.map((item) => ({
    ...item,
    officeNama: office.nama,
    officeRadiusMeter: office.radiusMeter,
  }));

  const today = toLocalDateString(new Date());
  const todayRecords = recentAttendance.filter((item) => toLocalDateString(item.waktu) === today);

  return {
    office: {
      id: office.id,
      nama: office.nama,
      alamat: office.alamat,
      radiusMeter: office.radiusMeter,
      latitude: office.latitude,
      longitude: office.longitude,
    },
    today: {
      tanggal: today,
      hasMasuk: todayRecords.some((item) => item.tipe === "masuk"),
      hasKeluar: todayRecords.some((item) => item.tipe === "keluar"),
      records: todayRecords,
    },
    recentAttendance,
    page: page.page,
    pageSize: page.pageSize,
    total: page.total,
    totalPages: page.totalPages,
  };
}

attendanceRoutes.get("/", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const page = await buildAttendancePage(db, user.id, {
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
  });
  if (!page) {
    return c.json({ error: "Lokasi kantor belum dikonfigurasi. Hubungi admin." }, 409);
  }
  return c.json(page);
});

attendanceRoutes.post("/", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const body = await c.req.json<AttendanceSubmitInput>();
  if (!body || !["masuk", "keluar"].includes(body.tipe)) {
    return c.json({ error: "Tipe presensi tidak valid" }, 400);
  }
  if (!Number.isFinite(body.latitude) || !Number.isFinite(body.longitude)) {
    return c.json({ error: "Koordinat lokasi tidak valid" }, 400);
  }

  const office = await resolveOffice(db, user.id);
  if (!office) {
    return c.json({ error: "Lokasi kantor belum dikonfigurasi. Hubungi admin." }, 409);
  }

  const today = toLocalDateString(new Date());
  const existing = await getStudentAttendance(db, user.id);
  const duplicate = existing.find((item) =>
    item.tipe === body.tipe && toLocalDateString(item.waktu) === today,
  );
  if (duplicate) {
    return c.json({ error: `Presensi ${body.tipe} untuk hari ini sudah tercatat` }, 409);
  }

  const jarakMeter = haversineMeters(body.latitude, body.longitude, office.latitude, office.longitude);
  const statusValid = jarakMeter <= office.radiusMeter;

  const [record] = await db.insert(attendance).values({
    siswaId: user.id,
    tipe: body.tipe as AttendanceType,
    waktu: Date.now(),
    latitude: body.latitude,
    longitude: body.longitude,
    jarakMeter,
    statusValid,
  }).returning();

  const responseRecord = {
    ...record,
    officeNama: office.nama,
    officeRadiusMeter: office.radiusMeter,
  } satisfies StudentAttendanceRecord;

  c.executionCtx.waitUntil(
    sendAttendanceWebhook(user, responseRecord).catch((error) => {
      console.error("Failed to send attendance Discord webhook", error);
    }),
  );

  return c.json({
    record: responseRecord,
  }, 201);
});
