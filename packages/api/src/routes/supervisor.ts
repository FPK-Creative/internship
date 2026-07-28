import { Hono } from "hono";
import type { Context } from "hono";
import { eq } from "drizzle-orm";
import type { LogbookReviewInput, MentorStudentSummary } from "@logbook/shared";
import { internships, logbookEntries, users } from "@logbook/shared";
import type { Env } from "../types";
import { dbMiddleware } from "../db-middleware";
import { requireAnyRole, requireAuth } from "../middleware";
import { getAllAttendance, getAllLogbooks, updateLogbookStatus } from "./admin";
import { paginateArray } from "../pagination";
import { createNotification, logbookReviewedNotification } from "../notifications";

export const supervisorRoutes = new Hono<Env>();

supervisorRoutes.use("*", dbMiddleware);
supervisorRoutes.use("*", requireAuth, requireAnyRole("pembimbing", "admin"));

function parseId(param: string): number | null {
  const id = Number(param);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function queryId(value: string | undefined): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function normalizeReviewPayload(body: any): LogbookReviewInput | null {
  const status = body?.status;
  if (!["pending", "approved", "rejected"].includes(status)) return null;
  return {
    status,
    catatanRevisi: typeof body?.catatanRevisi === "string" ? body.catatanRevisi.trim() || null : null,
  };
}

async function getAssignedSiswaIds(c: Context<Env>) {
  const db = c.get("db");
  const user = c.get("user");
  if (user.peran === "admin") return null;

  const rows = await db.select().from(internships).where(eq(internships.pembimbingId, user.id));
  return rows.map((row) => row.siswaId);
}

supervisorRoutes.get("/logbook", async (c) => {
  const db = c.get("db");
  const assignedIds = await getAssignedSiswaIds(c);
  const items = await getAllLogbooks(db);
  const studentId = queryId(c.req.query("studentId"));
  const logbooks = items.filter((item) =>
    (!assignedIds || assignedIds.includes(item.siswaId)) && (!studentId || item.siswaId === studentId),
  );
  const page = paginateArray(logbooks, {
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    q: c.req.query("q"),
  }, (item) => [item.siswaNama, item.siswaEmail, item.kegiatan, item.status, item.catatanRevisi, item.output]);
  return c.json({ logbooks: page.items, page: page.page, pageSize: page.pageSize, total: page.total, totalPages: page.totalPages });
});

supervisorRoutes.get("/students", async (c) => {
  const db = c.get("db");
  const assignedIds = await getAssignedSiswaIds(c);
  const [allLogbooks, allAttendance, userRows] = await Promise.all([
    getAllLogbooks(db),
    getAllAttendance(db),
    db.select().from(users),
  ]);

  const studentRows = userRows.filter((row) =>
    row.peran === "siswa" && (!assignedIds || assignedIds.includes(row.id)),
  );

  const students: MentorStudentSummary[] = studentRows.map((row) => {
    const studentLogbooks = allLogbooks.filter((item) => item.siswaId === row.id);
    const latestAttendance = allAttendance.find((item) => item.siswaId === row.id) ?? null;
    return {
      siswaId: row.id,
      nama: row.nama,
      email: row.email,
      sekolah: row.sekolah,
      perusahaan: row.perusahaan,
      pendingLogbooks: studentLogbooks.filter((item) => item.status === "pending").length,
      latestAttendanceAt: latestAttendance?.waktu ?? null,
      latestAttendanceValid: latestAttendance?.statusValid ?? null,
    };
  });

  return c.json({ students });
});

supervisorRoutes.patch("/logbook/:id", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const id = parseId(c.req.param("id"));
  const payload = normalizeReviewPayload(await c.req.json());
  if (!id || !payload) return c.json({ error: "Payload review tidak valid" }, 400);

  const [entry] = await db.select().from(logbookEntries).where(eq(logbookEntries.id, id));
  if (!entry) return c.json({ error: "Catatan logbook tidak ditemukan" }, 404);

  if (user.peran !== "admin") {
    const assignedIds = await getAssignedSiswaIds(c);
    if (!assignedIds?.includes(entry.siswaId)) {
      return c.json({ error: "Catatan ini bukan milik siswa bimbingan Anda" }, 403);
    }
  }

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

supervisorRoutes.get("/attendance", async (c) => {
  const db = c.get("db");
  const assignedIds = await getAssignedSiswaIds(c);
  const items = await getAllAttendance(db);
  const studentId = queryId(c.req.query("studentId"));
  const attendance = items.filter((item) =>
    (!assignedIds || assignedIds.includes(item.siswaId)) && (!studentId || item.siswaId === studentId),
  );
  const page = paginateArray(attendance, {
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    q: c.req.query("q"),
  }, (item) => [item.siswaNama, item.siswaEmail, item.tipe, item.statusValid ? "valid" : "tidak valid"]);
  return c.json({ attendance: page.items, page: page.page, pageSize: page.pageSize, total: page.total, totalPages: page.totalPages });
});
