import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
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

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));
