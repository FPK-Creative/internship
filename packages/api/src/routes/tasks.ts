import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import {
  internships,
  taskStatusHistory,
  tasks,
  users,
  type TaskPriority,
  type TaskRecord,
  type TaskStatus,
  type TaskStatusHistoryRecord,
  type UpsertTaskInput,
} from "@logbook/shared";
import type { Database, Env } from "../types";
import { dbMiddleware } from "../db-middleware";
import { requireAnyRole, requireAuth, requireRole } from "../middleware";
import { paginateArray } from "../pagination";
import { createNotification, taskAssignedNotification, taskStatusChangedNotification } from "../notifications";

export const studentTaskRoutes = new Hono<Env>();
export const adminTaskRoutes = new Hono<Env>();
export const supervisorTaskRoutes = new Hono<Env>();

const STATUSES = ["backlog", "progress", "review", "done", "blocked"] as const;
const PRIORITIES = ["rendah", "sedang", "tinggi"] as const;

function parseId(param: string): number | null {
  const id = Number(param);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function asText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isInteger(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function queryId(value: string | undefined): number | null {
  return asNumber(value);
}

function isTaskStatus(value: unknown): value is TaskStatus {
  return STATUSES.includes(value as TaskStatus);
}

function isTaskPriority(value: unknown): value is TaskPriority {
  return PRIORITIES.includes(value as TaskPriority);
}

function normalizeTaskPayload(body: any): UpsertTaskInput | null {
  const siswaId = asNumber(body?.siswaId);
  const title = asText(body?.title);
  if (!siswaId || !title) return null;

  const status = body?.status;
  const priority = body?.priority;
  return {
    siswaId,
    title,
    description: asText(body?.description),
    priority: isTaskPriority(priority) ? priority : "sedang",
    status: isTaskStatus(status) ? status : "backlog",
    dueDate: asText(body?.dueDate),
  };
}

function normalizeStatusPayload(body: any): TaskStatus | null {
  return isTaskStatus(body?.status) ? body.status : null;
}

function taskSearch(item: TaskRecord) {
  return [item.siswaNama, item.siswaEmail, item.title, item.description, item.priority, item.status];
}

async function getAssignedSiswaIds(db: Database, pembimbingId: number) {
  const rows = await db.select().from(internships).where(eq(internships.pembimbingId, pembimbingId));
  return rows.map((row) => row.siswaId);
}

async function assertTaskStudent(db: Database, siswaId: number) {
  const [student] = await db.select().from(users).where(eq(users.id, siswaId));
  if (!student || student.peran !== "siswa") return "Siswa tidak valid";
  return null;
}

export async function getAllTasks(db: Database): Promise<TaskRecord[]> {
  const [taskRows, userRows] = await Promise.all([
    db.select().from(tasks).orderBy(desc(tasks.updatedAt)),
    db.select().from(users),
  ]);
  const userMap = new Map(userRows.map((row) => [row.id, row]));

  return taskRows.map((task) => ({
    ...task,
    siswaNama: userMap.get(task.siswaId)?.nama ?? "Tidak diketahui",
    siswaEmail: userMap.get(task.siswaId)?.email ?? "-",
    creatorNama: userMap.get(task.createdBy)?.nama ?? "Tidak diketahui",
  }));
}

export async function getTaskHistory(db: Database, taskId: number): Promise<TaskStatusHistoryRecord[]> {
  const [historyRows, userRows] = await Promise.all([
    db.select().from(taskStatusHistory).where(eq(taskStatusHistory.taskId, taskId)).orderBy(desc(taskStatusHistory.createdAt)),
    db.select().from(users),
  ]);
  const userMap = new Map(userRows.map((row) => [row.id, row]));

  return historyRows.map((item) => ({
    ...item,
    actorNama: userMap.get(item.actorId)?.nama ?? "Tidak diketahui",
  }));
}

async function createTask(db: Database, actorId: number, payload: UpsertTaskInput) {
  const now = Date.now();
  const [created] = await db.insert(tasks).values({
    siswaId: payload.siswaId,
    createdBy: actorId,
    title: payload.title,
    description: payload.description ?? null,
    priority: payload.priority ?? "sedang",
    status: payload.status ?? "backlog",
    dueDate: payload.dueDate ?? null,
    createdAt: now,
    updatedAt: now,
  }).returning();

  await db.insert(taskStatusHistory).values({
    taskId: created.id,
    fromStatus: null,
    toStatus: created.status,
    actorId,
    createdAt: now,
  });

  return (await getAllTasks(db)).find((item) => item.id === created.id) ?? null;
}

async function updateTask(db: Database, taskId: number, actorId: number, payload: UpsertTaskInput) {
  const [existing] = await db.select().from(tasks).where(eq(tasks.id, taskId));
  if (!existing) return null;

  const now = Date.now();
  await db.update(tasks).set({
    siswaId: payload.siswaId,
    title: payload.title,
    description: payload.description ?? null,
    priority: payload.priority ?? "sedang",
    status: payload.status ?? "backlog",
    dueDate: payload.dueDate ?? null,
    updatedAt: now,
  }).where(eq(tasks.id, taskId));

  if (existing.status !== payload.status) {
    await db.insert(taskStatusHistory).values({
      taskId,
      fromStatus: existing.status,
      toStatus: payload.status ?? "backlog",
      actorId,
      createdAt: now,
    });
  }

  return (await getAllTasks(db)).find((item) => item.id === taskId) ?? null;
}

async function updateTaskStatus(db: Database, taskId: number, actorId: number, status: TaskStatus) {
  const [existing] = await db.select().from(tasks).where(eq(tasks.id, taskId));
  if (!existing) return null;
  if (existing.status === status) return (await getAllTasks(db)).find((item) => item.id === taskId) ?? null;

  const now = Date.now();
  await db.update(tasks).set({ status, updatedAt: now }).where(eq(tasks.id, taskId));
  await db.insert(taskStatusHistory).values({
    taskId,
    fromStatus: existing.status,
    toStatus: status,
    actorId,
    createdAt: now,
  });

  return (await getAllTasks(db)).find((item) => item.id === taskId) ?? null;
}

async function deleteTask(db: Database, taskId: number) {
  await db.delete(taskStatusHistory).where(eq(taskStatusHistory.taskId, taskId));
  await db.delete(tasks).where(eq(tasks.id, taskId));
}

async function mentorCanAccessTask(db: Database, pembimbingId: number, taskId: number) {
  const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId));
  if (!task) return { task: null, allowed: false };
  const assignedIds = await getAssignedSiswaIds(db, pembimbingId);
  return { task, allowed: assignedIds.includes(task.siswaId) };
}

studentTaskRoutes.use("*", dbMiddleware);
studentTaskRoutes.use("*", requireAuth, requireRole("siswa"));

studentTaskRoutes.get("/", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const status = c.req.query("status");
  const items = (await getAllTasks(db)).filter((item) =>
    item.siswaId === user.id && (!status || item.status === status),
  );
  const page = paginateArray(items, {
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
  });
  return c.json({ tasks: page.items, page: page.page, pageSize: page.pageSize, total: page.total, totalPages: page.totalPages });
});

studentTaskRoutes.get("/:id/history", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "ID tugas tidak valid" }, 400);
  const [task] = await db.select().from(tasks).where(eq(tasks.id, id));
  if (!task) return c.json({ error: "Tugas tidak ditemukan" }, 404);
  if (task.siswaId !== user.id) return c.json({ error: "Tugas ini bukan milik Anda" }, 403);
  return c.json({ history: await getTaskHistory(db, id) });
});

studentTaskRoutes.patch("/:id/status", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const id = parseId(c.req.param("id"));
  const status = normalizeStatusPayload(await c.req.json());
  if (!id || !status) return c.json({ error: "Status tugas tidak valid" }, 400);

  const [task] = await db.select().from(tasks).where(eq(tasks.id, id));
  if (!task) return c.json({ error: "Tugas tidak ditemukan" }, 404);
  if (task.siswaId !== user.id) return c.json({ error: "Tugas ini bukan milik Anda" }, 403);

  const updated = await updateTaskStatus(db, id, user.id, status);
  if (task.status !== status) {
    c.executionCtx.waitUntil(createNotification(db, c.env, taskStatusChangedNotification({
      creatorId: task.createdBy,
      actorId: user.id,
      taskId: task.id,
      title: task.title,
      status,
    })).catch((error) => console.error("Failed to create task status notification", error)));
  }
  return c.json({ task: updated });
});

adminTaskRoutes.use("*", dbMiddleware);
adminTaskRoutes.use("*", requireAuth, requireRole("admin"));

adminTaskRoutes.get("/", async (c) => {
  const status = c.req.query("status");
  const studentId = queryId(c.req.query("studentId"));
  const items = (await getAllTasks(c.get("db"))).filter((item) =>
    (!status || item.status === status) && (!studentId || item.siswaId === studentId),
  );
  const page = paginateArray(items, {
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    q: c.req.query("q"),
  }, taskSearch);
  return c.json({ tasks: page.items, page: page.page, pageSize: page.pageSize, total: page.total, totalPages: page.totalPages });
});

adminTaskRoutes.post("/", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const payload = normalizeTaskPayload(await c.req.json());
  if (!payload) return c.json({ error: "Data tugas tidak valid" }, 400);
  const studentError = await assertTaskStudent(db, payload.siswaId);
  if (studentError) return c.json({ error: studentError }, 400);
  const task = await createTask(db, user.id, payload);
  if (task) {
    c.executionCtx.waitUntil(createNotification(db, c.env, taskAssignedNotification({
      siswaId: task.siswaId,
      taskId: task.id,
      title: task.title,
    })).catch((error) => console.error("Failed to create task notification", error)));
  }
  return c.json({ task }, 201);
});

adminTaskRoutes.patch("/:id", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const id = parseId(c.req.param("id"));
  const payload = normalizeTaskPayload(await c.req.json());
  if (!id || !payload) return c.json({ error: "Data tugas tidak valid" }, 400);
  const studentError = await assertTaskStudent(db, payload.siswaId);
  if (studentError) return c.json({ error: studentError }, 400);
  const task = await updateTask(db, id, user.id, payload);
  if (!task) return c.json({ error: "Tugas tidak ditemukan" }, 404);
  return c.json({ task });
});

adminTaskRoutes.patch("/:id/status", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const id = parseId(c.req.param("id"));
  const status = normalizeStatusPayload(await c.req.json());
  if (!id || !status) return c.json({ error: "Status tugas tidak valid" }, 400);
  const task = await updateTaskStatus(db, id, user.id, status);
  if (!task) return c.json({ error: "Tugas tidak ditemukan" }, 404);
  return c.json({ task });
});

adminTaskRoutes.get("/:id/history", async (c) => {
  const db = c.get("db");
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "ID tugas tidak valid" }, 400);
  return c.json({ history: await getTaskHistory(db, id) });
});

adminTaskRoutes.delete("/:id", async (c) => {
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "ID tugas tidak valid" }, 400);
  await deleteTask(c.get("db"), id);
  return c.json({ ok: true });
});

supervisorTaskRoutes.use("*", dbMiddleware);
supervisorTaskRoutes.use("*", requireAuth, requireAnyRole("pembimbing", "admin"));

supervisorTaskRoutes.get("/", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const status = c.req.query("status");
  const studentId = queryId(c.req.query("studentId"));
  const allTasks = await getAllTasks(db);
  const assignedIds = user.peran === "admin" ? null : await getAssignedSiswaIds(db, user.id);
  const items = allTasks.filter((item) =>
    (!assignedIds || assignedIds.includes(item.siswaId)) &&
    (!status || item.status === status) &&
    (!studentId || item.siswaId === studentId),
  );
  const page = paginateArray(items, {
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    q: c.req.query("q"),
  }, taskSearch);
  return c.json({ tasks: page.items, page: page.page, pageSize: page.pageSize, total: page.total, totalPages: page.totalPages });
});

supervisorTaskRoutes.post("/", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const payload = normalizeTaskPayload(await c.req.json());
  if (!payload) return c.json({ error: "Data tugas tidak valid" }, 400);
  const studentError = await assertTaskStudent(db, payload.siswaId);
  if (studentError) return c.json({ error: studentError }, 400);
  if (user.peran !== "admin" && !(await getAssignedSiswaIds(db, user.id)).includes(payload.siswaId)) {
    return c.json({ error: "Siswa ini bukan bimbingan Anda" }, 403);
  }
  const task = await createTask(db, user.id, payload);
  if (task) {
    c.executionCtx.waitUntil(createNotification(db, c.env, taskAssignedNotification({
      siswaId: task.siswaId,
      taskId: task.id,
      title: task.title,
    })).catch((error) => console.error("Failed to create task notification", error)));
  }
  return c.json({ task }, 201);
});

supervisorTaskRoutes.patch("/:id", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const id = parseId(c.req.param("id"));
  const payload = normalizeTaskPayload(await c.req.json());
  if (!id || !payload) return c.json({ error: "Data tugas tidak valid" }, 400);
  const studentError = await assertTaskStudent(db, payload.siswaId);
  if (studentError) return c.json({ error: studentError }, 400);
  if (user.peran !== "admin") {
    const access = await mentorCanAccessTask(db, user.id, id);
    if (!access.task) return c.json({ error: "Tugas tidak ditemukan" }, 404);
    const assignedIds = await getAssignedSiswaIds(db, user.id);
    if (!access.allowed || !assignedIds.includes(payload.siswaId)) return c.json({ error: "Siswa ini bukan bimbingan Anda" }, 403);
  }
  const task = await updateTask(db, id, user.id, payload);
  if (!task) return c.json({ error: "Tugas tidak ditemukan" }, 404);
  return c.json({ task });
});

supervisorTaskRoutes.patch("/:id/status", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const id = parseId(c.req.param("id"));
  const status = normalizeStatusPayload(await c.req.json());
  if (!id || !status) return c.json({ error: "Status tugas tidak valid" }, 400);
  if (user.peran !== "admin") {
    const access = await mentorCanAccessTask(db, user.id, id);
    if (!access.task) return c.json({ error: "Tugas tidak ditemukan" }, 404);
    if (!access.allowed) return c.json({ error: "Tugas ini bukan milik siswa bimbingan Anda" }, 403);
  }
  const task = await updateTaskStatus(db, id, user.id, status);
  if (!task) return c.json({ error: "Tugas tidak ditemukan" }, 404);
  return c.json({ task });
});

supervisorTaskRoutes.get("/:id/history", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "ID tugas tidak valid" }, 400);
  if (user.peran !== "admin") {
    const access = await mentorCanAccessTask(db, user.id, id);
    if (!access.task) return c.json({ error: "Tugas tidak ditemukan" }, 404);
    if (!access.allowed) return c.json({ error: "Tugas ini bukan milik siswa bimbingan Anda" }, 403);
  }
  return c.json({ history: await getTaskHistory(db, id) });
});

supervisorTaskRoutes.delete("/:id", async (c) => {
  const db = c.get("db");
  const user = c.get("user");
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "ID tugas tidak valid" }, 400);
  if (user.peran !== "admin") {
    const access = await mentorCanAccessTask(db, user.id, id);
    if (!access.task) return c.json({ error: "Tugas tidak ditemukan" }, 404);
    if (!access.allowed) return c.json({ error: "Tugas ini bukan milik siswa bimbingan Anda" }, 403);
  }
  await deleteTask(db, id);
  return c.json({ ok: true });
});
