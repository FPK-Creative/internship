import { index, sqliteTable, text, integer, real, uniqueIndex } from "drizzle-orm/sqlite-core";
import { relations } from "drizzle-orm";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nama: text("nama").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  peran: text("peran", { enum: ["siswa", "pembimbing", "admin"] }).notNull(),
  sekolah: text("sekolah"),
  perusahaan: text("perusahaan"),
  createdAt: integer("created_at").notNull().$defaultFn(() => Date.now()),
});

export const offices = sqliteTable("offices", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nama: text("nama").notNull(),
  alamat: text("alamat"),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  radiusMeter: integer("radius_meter").notNull().default(100),
});

export const internships = sqliteTable("internships", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  siswaId: integer("siswa_id").notNull().references(() => users.id),
  pembimbingId: integer("pembimbing_id").notNull().references(() => users.id),
  officeId: integer("office_id").references(() => offices.id),
  perusahaan: text("perusahaan").notNull(),
  posisi: text("posisi"),
  tanggalMulai: text("tanggal_mulai").notNull(),
  tanggalSelesai: text("tanggal_selesai").notNull(),
  targetJam: integer("target_jam").notNull(),
  createdAt: integer("created_at").notNull().$defaultFn(() => Date.now()),
});

export const logbookEntries = sqliteTable("logbook_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  siswaId: integer("siswa_id").notNull().references(() => users.id),
  tanggal: text("tanggal").notNull(),
  jamMulai: text("jam_mulai"),
  jamSelesai: text("jam_selesai"),
  kegiatan: text("kegiatan").notNull(),
  kendala: text("kendala"),
  solusi: text("solusi"),
  output: text("output"),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  disetujuiOleh: integer("disetujui_oleh").references(() => users.id),
  disetujuiPada: integer("disetujui_pada"),
  catatanRevisi: text("catatan_revisi"),
  createdAt: integer("created_at").notNull().$defaultFn(() => Date.now()),
  updatedAt: integer("updated_at").notNull().$defaultFn(() => Date.now()).$onUpdateFn(() => Date.now()),
});

export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  siswaId: integer("siswa_id").notNull().references(() => users.id),
  createdBy: integer("created_by").notNull().references(() => users.id),
  title: text("title").notNull(),
  description: text("description"),
  priority: text("priority", { enum: ["rendah", "sedang", "tinggi"] }).notNull().default("sedang"),
  status: text("status", { enum: ["backlog", "progress", "review", "done", "blocked"] }).notNull().default("backlog"),
  dueDate: text("due_date"),
  createdAt: integer("created_at").notNull().$defaultFn(() => Date.now()),
  updatedAt: integer("updated_at").notNull().$defaultFn(() => Date.now()).$onUpdateFn(() => Date.now()),
});

export const taskStatusHistory = sqliteTable("task_status_history", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  taskId: integer("task_id").notNull().references(() => tasks.id),
  fromStatus: text("from_status", { enum: ["backlog", "progress", "review", "done", "blocked"] }),
  toStatus: text("to_status", { enum: ["backlog", "progress", "review", "done", "blocked"] }).notNull(),
  actorId: integer("actor_id").notNull().references(() => users.id),
  createdAt: integer("created_at").notNull().$defaultFn(() => Date.now()),
});

export const notifications = sqliteTable("notifications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull().references(() => users.id),
  kind: text("kind", { enum: ["task_assigned", "task_status_changed", "logbook_submitted", "logbook_reviewed"] }).notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  href: text("href"),
  readAt: integer("read_at"),
  createdAt: integer("created_at").notNull().$defaultFn(() => Date.now()),
}, (table) => [
  index("notifications_user_created_idx").on(table.userId, table.createdAt),
]);

export const pushSubscriptions = sqliteTable("push_subscriptions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull().references(() => users.id),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userAgent: text("user_agent"),
  createdAt: integer("created_at").notNull().$defaultFn(() => Date.now()),
  updatedAt: integer("updated_at").notNull().$defaultFn(() => Date.now()).$onUpdateFn(() => Date.now()),
}, (table) => [
  uniqueIndex("push_subscriptions_endpoint_idx").on(table.endpoint),
  index("push_subscriptions_user_idx").on(table.userId),
]);

export const attendance = sqliteTable("attendance", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  siswaId: integer("siswa_id").notNull().references(() => users.id),
  tipe: text("tipe", { enum: ["masuk", "keluar"] }).notNull(),
  waktu: integer("waktu").notNull(),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  jarakMeter: integer("jarak_meter").notNull(),
  statusValid: integer("status_valid", { mode: "boolean" }).notNull(),
  createdAt: integer("created_at").notNull().$defaultFn(() => Date.now()),
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  expiresAt: integer("expires_at").notNull(),
  createdAt: integer("created_at").notNull().$defaultFn(() => Date.now()),
});

// --- Relations ---
export const usersRelations = relations(users, ({ many }) => ({
  internships: many(internships),
  logbookEntries: many(logbookEntries),
  tasks: many(tasks),
  notifications: many(notifications),
  pushSubscriptions: many(pushSubscriptions),
  sessions: many(sessions),
}));

export const internshipsRelations = relations(internships, ({ one }) => ({
  siswa: one(users, { fields: [internships.siswaId], references: [users.id], relationName: "siswa" }),
  pembimbing: one(users, { fields: [internships.pembimbingId], references: [users.id], relationName: "pembimbing" }),
  office: one(offices, { fields: [internships.officeId], references: [offices.id] }),
}));

export const logbookEntriesRelations = relations(logbookEntries, ({ one }) => ({
  siswa: one(users, { fields: [logbookEntries.siswaId], references: [users.id] }),
  approver: one(users, { fields: [logbookEntries.disetujuiOleh], references: [users.id] }),
}));

export const attendanceRelations = relations(attendance, ({ one }) => ({
  siswa: one(users, { fields: [attendance.siswaId], references: [users.id] }),
}));

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  siswa: one(users, { fields: [tasks.siswaId], references: [users.id], relationName: "taskSiswa" }),
  creator: one(users, { fields: [tasks.createdBy], references: [users.id], relationName: "taskCreator" }),
  history: many(taskStatusHistory),
}));

export const taskStatusHistoryRelations = relations(taskStatusHistory, ({ one }) => ({
  task: one(tasks, { fields: [taskStatusHistory.taskId], references: [tasks.id] }),
  actor: one(users, { fields: [taskStatusHistory.actorId], references: [users.id] }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, { fields: [notifications.userId], references: [users.id] }),
}));

export const pushSubscriptionsRelations = relations(pushSubscriptions, ({ one }) => ({
  user: one(users, { fields: [pushSubscriptions.userId], references: [users.id] }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));
