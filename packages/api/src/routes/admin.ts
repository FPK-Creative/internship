import { Hono } from "hono";
import bcrypt from "bcryptjs";
import { and, desc, eq, inArray } from "drizzle-orm";
import {
  attendance,
  internships,
  logbookEntries,
  offices,
  sessions,
  taskStatusHistory,
  tasks,
  users,
  type AdminAttendanceRecord,
  type AdminInternship,
  type AdminLogbookRecord,
  type AdminOverview,
  type AdminUser,
  type InternshipRecord,
  type LogbookReviewInput,
  type OfficeRecord,
  type UpsertInternshipInput,
  type UpsertOfficeInput,
  type UpsertUserInput,
} from "@logbook/shared";
import type { Env, Database } from "../types";
import { dbMiddleware } from "../db-middleware";
import { requireAuth, requireRole } from "../middleware";
import { paginateArray } from "../pagination";
import { createNotification, logbookReviewedNotification } from "../notifications";

export const adminRoutes = new Hono<Env>();

adminRoutes.use("*", dbMiddleware);
adminRoutes.use("*", requireAuth, requireRole("admin"));

function asText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function parseId(param: string): number | null {
  const id = Number(param);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function normalizeUserPayload(body: any): UpsertUserInput | null {
  const nama = asText(body?.nama);
  const email = asText(body?.email)?.toLowerCase();
  const peran = body?.peran;
  if (!nama || !email || !["siswa", "pembimbing", "admin"].includes(peran)) return null;
  return {
    nama,
    email,
    peran,
    sekolah: asText(body?.sekolah),
    perusahaan: asText(body?.perusahaan),
    password: asText(body?.password) ?? undefined,
  };
}

function normalizeOfficePayload(body: any): UpsertOfficeInput | null {
  const nama = asText(body?.nama);
  const latitude = asNumber(body?.latitude);
  const longitude = asNumber(body?.longitude);
  if (!nama || latitude === null || longitude === null) return null;
  return {
    nama,
    alamat: asText(body?.alamat),
    latitude,
    longitude,
    radiusMeter: asNumber(body?.radiusMeter) ?? 100,
  };
}

function normalizeInternshipPayload(body: any): UpsertInternshipInput | null {
  const siswaId = asNumber(body?.siswaId);
  const pembimbingId = asNumber(body?.pembimbingId);
  const perusahaan = asText(body?.perusahaan);
  const tanggalMulai = asText(body?.tanggalMulai);
  const tanggalSelesai = asText(body?.tanggalSelesai);
  const targetJam = asNumber(body?.targetJam);
  if (
    siswaId === null ||
    pembimbingId === null ||
    !perusahaan ||
    !tanggalMulai ||
    !tanggalSelesai ||
    targetJam === null
  ) return null;

  return {
    siswaId,
    pembimbingId,
    officeId: asNumber(body?.officeId),
    perusahaan,
    posisi: asText(body?.posisi),
    tanggalMulai,
    tanggalSelesai,
    targetJam,
  };
}

export async function getAllUsers(db: Database): Promise<AdminUser[]> {
  const rows = await db.select().from(users).orderBy(desc(users.createdAt));
  return rows.map((row) => ({
    id: row.id,
    nama: row.nama,
    email: row.email,
    peran: row.peran,
    sekolah: row.sekolah,
    perusahaan: row.perusahaan,
    createdAt: row.createdAt,
  }));
}

export async function getAllOffices(db: Database): Promise<OfficeRecord[]> {
  return db.select().from(offices).orderBy(desc(offices.id));
}

export async function getAllInternships(db: Database): Promise<AdminInternship[]> {
  const [items, userRows, officeRows] = await Promise.all([
    db.select().from(internships).orderBy(desc(internships.createdAt)),
    db.select().from(users),
    db.select().from(offices),
  ]);

  const userMap = new Map(userRows.map((row) => [row.id, row]));
  const officeMap = new Map(officeRows.map((row) => [row.id, row]));

  return items.map((item) => ({
    ...item,
    siswaNama: userMap.get(item.siswaId)?.nama ?? "Tidak diketahui",
    pembimbingNama: userMap.get(item.pembimbingId)?.nama ?? "Tidak diketahui",
    officeNama: item.officeId ? officeMap.get(item.officeId)?.nama ?? null : null,
  }));
}

export async function getAllAttendance(db: Database): Promise<AdminAttendanceRecord[]> {
  const [items, userRows] = await Promise.all([
    db.select().from(attendance).orderBy(desc(attendance.waktu)),
    db.select().from(users),
  ]);
  const userMap = new Map(userRows.map((row) => [row.id, row]));

  return items.map((item) => ({
    ...item,
    siswaNama: userMap.get(item.siswaId)?.nama ?? "Tidak diketahui",
    siswaEmail: userMap.get(item.siswaId)?.email ?? "-",
  }));
}

export async function getAllLogbooks(db: Database): Promise<AdminLogbookRecord[]> {
  const [items, userRows] = await Promise.all([
    db.select().from(logbookEntries).orderBy(desc(logbookEntries.updatedAt)),
    db.select().from(users),
  ]);
  const userMap = new Map(userRows.map((row) => [row.id, row]));

  return items.map((item) => ({
    ...item,
    siswaNama: userMap.get(item.siswaId)?.nama ?? "Tidak diketahui",
    siswaEmail: userMap.get(item.siswaId)?.email ?? "-",
    approverNama: item.disetujuiOleh ? userMap.get(item.disetujuiOleh)?.nama ?? null : null,
  }));
}

async function buildOverview(db: Database): Promise<AdminOverview> {
  const [userItems, officeItems, internshipItems, attendanceItems, logbookItems] = await Promise.all([
    getAllUsers(db),
    getAllOffices(db),
    getAllInternships(db),
    getAllAttendance(db),
    getAllLogbooks(db),
  ]);

  return {
    summary: {
      totalUsers: userItems.length,
      totalSiswa: userItems.filter((item) => item.peran === "siswa").length,
      totalPembimbing: userItems.filter((item) => item.peran === "pembimbing").length,
      totalAdmin: userItems.filter((item) => item.peran === "admin").length,
      totalInternships: internshipItems.length,
      totalOffices: officeItems.length,
      totalAttendance: attendanceItems.length,
      totalLogbooks: logbookItems.length,
      pendingLogbooks: logbookItems.filter((item) => item.status === "pending").length,
    },
    users: userItems,
    internships: internshipItems,
    offices: officeItems,
    attendance: attendanceItems,
    logbooks: logbookItems,
  };
}

async function assertInternshipLinks(db: Database, payload: UpsertInternshipInput) {
  const linkedUsers = await db.select().from(users).where(inArray(users.id, [payload.siswaId, payload.pembimbingId]));
  const siswa = linkedUsers.find((item) => item.id === payload.siswaId);
  const pembimbing = linkedUsers.find((item) => item.id === payload.pembimbingId);

  if (!siswa || siswa.peran !== "siswa") return "Siswa tidak valid";
  if (!pembimbing || !["pembimbing", "admin"].includes(pembimbing.peran)) return "Pembimbing tidak valid";

  if (payload.officeId) {
    const [office] = await db.select().from(offices).where(eq(offices.id, payload.officeId));
    if (!office) return "Office tidak ditemukan";
  }

  return null;
}

function normalizeReviewPayload(body: any): LogbookReviewInput | null {
  const status = body?.status;
  if (!["pending", "approved", "rejected"].includes(status)) return null;
  return {
    status,
    catatanRevisi: asText(body?.catatanRevisi),
  };
}

export async function updateLogbookStatus(db: Database, logbookId: number, reviewerId: number, payload: LogbookReviewInput) {
  const patch =
    payload.status === "pending"
      ? {
          status: payload.status,
          disetujuiOleh: null,
          disetujuiPada: null,
          catatanRevisi: payload.catatanRevisi ?? null,
        }
      : {
          status: payload.status,
          disetujuiOleh: reviewerId,
          disetujuiPada: Date.now(),
          catatanRevisi: payload.catatanRevisi ?? null,
        };

  await db.update(logbookEntries).set(patch).where(eq(logbookEntries.id, logbookId));
  const items = await getAllLogbooks(db);
  return items.find((item) => item.id === logbookId) ?? null;
}

async function deleteUserCascade(db: Database, userId: number) {
  await db.update(logbookEntries).set({
    disetujuiOleh: null,
    disetujuiPada: null,
  }).where(eq(logbookEntries.disetujuiOleh, userId));

  await db.delete(attendance).where(eq(attendance.siswaId, userId));
  await db.delete(logbookEntries).where(eq(logbookEntries.siswaId, userId));
  const ownedTasks = await db.select().from(tasks).where(eq(tasks.siswaId, userId));
  const createdTasks = await db.select().from(tasks).where(eq(tasks.createdBy, userId));
  for (const task of [...ownedTasks, ...createdTasks]) {
    await db.delete(taskStatusHistory).where(eq(taskStatusHistory.taskId, task.id));
  }
  await db.delete(taskStatusHistory).where(eq(taskStatusHistory.actorId, userId));
  await db.delete(tasks).where(eq(tasks.siswaId, userId));
  await db.delete(tasks).where(eq(tasks.createdBy, userId));
  await db.delete(internships).where(eq(internships.siswaId, userId));
  await db.delete(internships).where(eq(internships.pembimbingId, userId));
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await db.delete(users).where(eq(users.id, userId));
}

adminRoutes.get("/overview", async (c) => {
  const db = c.get("db");
  return c.json(await buildOverview(db));
});

adminRoutes.get("/users", async (c) => {
  const db = c.get("db");
  return c.json({ users: await getAllUsers(db) });
});

adminRoutes.post("/users", async (c) => {
  const db = c.get("db");
  const payload = normalizeUserPayload(await c.req.json());
  if (!payload || !payload.password) return c.json({ error: "Data user tidak lengkap" }, 400);

  try {
    const [created] = await db.insert(users).values({
      nama: payload.nama,
      email: payload.email,
      peran: payload.peran,
      sekolah: payload.sekolah ?? null,
      perusahaan: payload.perusahaan ?? null,
      passwordHash: await bcrypt.hash(payload.password, 10),
    }).returning();

    return c.json({
      user: {
        id: created.id,
        nama: created.nama,
        email: created.email,
        peran: created.peran,
        sekolah: created.sekolah,
        perusahaan: created.perusahaan,
        createdAt: created.createdAt,
      },
    }, 201);
  } catch {
    return c.json({ error: "Gagal membuat user. Pastikan email unik." }, 400);
  }
});

adminRoutes.patch("/users/:id", async (c) => {
  const db = c.get("db");
  const id = parseId(c.req.param("id"));
  const payload = normalizeUserPayload(await c.req.json());
  if (!id || !payload) return c.json({ error: "Data user tidak valid" }, 400);

  const [existing] = await db.select().from(users).where(eq(users.id, id));
  if (!existing) return c.json({ error: "User tidak ditemukan" }, 404);

  try {
    await db.update(users).set({
      nama: payload.nama,
      email: payload.email,
      peran: payload.peran,
      sekolah: payload.sekolah ?? null,
      perusahaan: payload.perusahaan ?? null,
      ...(payload.password ? { passwordHash: await bcrypt.hash(payload.password, 10) } : {}),
    }).where(eq(users.id, id));
  } catch {
    return c.json({ error: "Gagal mengubah user. Pastikan email unik." }, 400);
  }

  const items = await getAllUsers(db);
  return c.json({ user: items.find((item) => item.id === id) });
});

adminRoutes.delete("/users/:id", async (c) => {
  const db = c.get("db");
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "ID user tidak valid" }, 400);
  const forceDelete = c.req.query("force") === "1";

  const [linkedInternship, linkedAttendance, linkedLogbook, linkedTask, linkedSession] = await Promise.all([
    db.select().from(internships).where(and(eq(internships.siswaId, id))).limit(1),
    db.select().from(attendance).where(eq(attendance.siswaId, id)).limit(1),
    db.select().from(logbookEntries).where(eq(logbookEntries.siswaId, id)).limit(1),
    db.select().from(tasks).where(eq(tasks.siswaId, id)).limit(1),
    db.select().from(sessions).where(eq(sessions.userId, id)).limit(1),
  ]);
  const [linkedInternshipAsMentor] = await db.select().from(internships).where(eq(internships.pembimbingId, id)).limit(1);
  const [linkedTaskAsCreator] = await db.select().from(tasks).where(eq(tasks.createdBy, id)).limit(1);
  const [linkedTaskHistory] = await db.select().from(taskStatusHistory).where(eq(taskStatusHistory.actorId, id)).limit(1);

  if (linkedInternship[0] || linkedInternshipAsMentor || linkedAttendance[0] || linkedLogbook[0] || linkedTask[0] || linkedTaskAsCreator || linkedTaskHistory || linkedSession[0]) {
    if (forceDelete) {
      await deleteUserCascade(db, id);
      return c.json({ ok: true, forced: true });
    }
    return c.json({ error: "User masih dipakai oleh data lain dan tidak bisa dihapus" }, 409);
  }

  await db.delete(users).where(eq(users.id, id));
  return c.json({ ok: true });
});

adminRoutes.get("/offices", async (c) => {
  const db = c.get("db");
  return c.json({ offices: await getAllOffices(db) });
});

adminRoutes.post("/offices", async (c) => {
  const db = c.get("db");
  const payload = normalizeOfficePayload(await c.req.json());
  if (!payload) return c.json({ error: "Data office tidak valid" }, 400);

  const [created] = await db.insert(offices).values({
    nama: payload.nama,
    alamat: payload.alamat ?? null,
    latitude: payload.latitude,
    longitude: payload.longitude,
    radiusMeter: payload.radiusMeter ?? 100,
  }).returning();

  return c.json({ office: created }, 201);
});

adminRoutes.patch("/offices/:id", async (c) => {
  const db = c.get("db");
  const id = parseId(c.req.param("id"));
  const payload = normalizeOfficePayload(await c.req.json());
  if (!id || !payload) return c.json({ error: "Data office tidak valid" }, 400);

  await db.update(offices).set({
    nama: payload.nama,
    alamat: payload.alamat ?? null,
    latitude: payload.latitude,
    longitude: payload.longitude,
    radiusMeter: payload.radiusMeter ?? 100,
  }).where(eq(offices.id, id));

  const [office] = await db.select().from(offices).where(eq(offices.id, id));
  if (!office) return c.json({ error: "Office tidak ditemukan" }, 404);
  return c.json({ office });
});

adminRoutes.delete("/offices/:id", async (c) => {
  const db = c.get("db");
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "ID office tidak valid" }, 400);

  const [linkedInternship] = await db.select().from(internships).where(eq(internships.officeId, id)).limit(1);
  if (linkedInternship) return c.json({ error: "Office masih dipakai oleh data magang" }, 409);

  await db.delete(offices).where(eq(offices.id, id));
  return c.json({ ok: true });
});

adminRoutes.get("/internships", async (c) => {
  const db = c.get("db");
  return c.json({ internships: await getAllInternships(db) });
});

adminRoutes.post("/internships", async (c) => {
  const db = c.get("db");
  const payload = normalizeInternshipPayload(await c.req.json());
  if (!payload) return c.json({ error: "Data magang tidak valid" }, 400);
  const linkError = await assertInternshipLinks(db, payload);
  if (linkError) return c.json({ error: linkError }, 400);

  const [created] = await db.insert(internships).values({
    siswaId: payload.siswaId,
    pembimbingId: payload.pembimbingId,
    officeId: payload.officeId ?? null,
    perusahaan: payload.perusahaan,
    posisi: payload.posisi ?? null,
    tanggalMulai: payload.tanggalMulai,
    tanggalSelesai: payload.tanggalSelesai,
    targetJam: payload.targetJam,
  }).returning();

  const items = await getAllInternships(db);
  return c.json({ internship: items.find((item) => item.id === created.id) }, 201);
});

adminRoutes.patch("/internships/:id", async (c) => {
  const db = c.get("db");
  const id = parseId(c.req.param("id"));
  const payload = normalizeInternshipPayload(await c.req.json());
  if (!id || !payload) return c.json({ error: "Data magang tidak valid" }, 400);
  const linkError = await assertInternshipLinks(db, payload);
  if (linkError) return c.json({ error: linkError }, 400);

  await db.update(internships).set({
    siswaId: payload.siswaId,
    pembimbingId: payload.pembimbingId,
    officeId: payload.officeId ?? null,
    perusahaan: payload.perusahaan,
    posisi: payload.posisi ?? null,
    tanggalMulai: payload.tanggalMulai,
    tanggalSelesai: payload.tanggalSelesai,
    targetJam: payload.targetJam,
  }).where(eq(internships.id, id));

  const items = await getAllInternships(db);
  const internship = items.find((item) => item.id === id);
  if (!internship) return c.json({ error: "Data magang tidak ditemukan" }, 404);
  return c.json({ internship });
});

adminRoutes.delete("/internships/:id", async (c) => {
  const db = c.get("db");
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "ID magang tidak valid" }, 400);
  await db.delete(internships).where(eq(internships.id, id));
  return c.json({ ok: true });
});

adminRoutes.get("/attendance", async (c) => {
  const db = c.get("db");
  const studentId = asNumber(c.req.query("studentId"));
  const items = (await getAllAttendance(db)).filter((item) => !studentId || item.siswaId === studentId);
  const page = paginateArray(items, {
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    q: c.req.query("q"),
  }, (item) => [item.siswaNama, item.siswaEmail, item.tipe, item.statusValid ? "valid" : "tidak valid"]);
  return c.json({ attendance: page.items, page: page.page, pageSize: page.pageSize, total: page.total, totalPages: page.totalPages });
});

adminRoutes.get("/attendance/:id", async (c) => {
  const db = c.get("db");
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "ID presensi tidak valid" }, 400);
  const items = await getAllAttendance(db);
  const record = items.find((item) => item.id === id);
  if (!record) return c.json({ error: "Data presensi tidak ditemukan" }, 404);
  return c.json({ record });
});

adminRoutes.delete("/attendance/:id", async (c) => {
  const db = c.get("db");
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "ID presensi tidak valid" }, 400);
  await db.delete(attendance).where(eq(attendance.id, id));
  return c.json({ ok: true });
});

adminRoutes.get("/logbook", async (c) => {
  const db = c.get("db");
  const studentId = asNumber(c.req.query("studentId"));
  const items = (await getAllLogbooks(db)).filter((item) => !studentId || item.siswaId === studentId);
  const page = paginateArray(items, {
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    q: c.req.query("q"),
  }, (item) => [item.siswaNama, item.siswaEmail, item.kegiatan, item.status, item.catatanRevisi, item.output]);
  return c.json({ logbooks: page.items, page: page.page, pageSize: page.pageSize, total: page.total, totalPages: page.totalPages });
});

adminRoutes.patch("/logbook/:id", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const id = parseId(c.req.param("id"));
  const payload = normalizeReviewPayload(await c.req.json());
  if (!id || !payload) return c.json({ error: "Payload review tidak valid" }, 400);

  const [entry] = await db.select().from(logbookEntries).where(eq(logbookEntries.id, id));
  if (!entry) return c.json({ error: "Catatan logbook tidak ditemukan" }, 404);

  const updated = await updateLogbookStatus(db, id, user.id, payload);
  if (updated) {
    c.executionCtx.waitUntil(createNotification(db, c.env, logbookReviewedNotification({
      siswaId: updated.siswaId,
      entryId: updated.id,
      status: updated.status,
    })).catch((error) => console.error("Failed to create logbook review notification", error)));
  }
  return c.json({ logbook: updated });
});

adminRoutes.delete("/logbook/:id", async (c) => {
  const db = c.get("db");
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "ID logbook tidak valid" }, 400);
  await db.delete(logbookEntries).where(eq(logbookEntries.id, id));
  return c.json({ ok: true });
});
