import { Hono } from "hono";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { users, type ProfileUpdateInput } from "@logbook/shared";
import type { Env } from "../types";
import { createSession, getSessionUser, destroySession, toSafeUser } from "../auth";
import { dbMiddleware } from "../db-middleware";
import { requireAuth } from "../middleware";

export const authRoutes = new Hono<Env>();

authRoutes.use("*", dbMiddleware);

authRoutes.post("/login", async (c) => {
  const db = c.get("db");
  const { email, password } = await c.req.json();
  if (!email || !password) return c.json({ error: "Email dan password wajib diisi" }, 400);
  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    return c.json({ error: "Email atau kata sandi salah" }, 401);
  await createSession(db, user.id, c);
  return c.json({ user: toSafeUser(user) });
});

authRoutes.post("/logout", async (c) => {
  destroySession(c);
  return c.json({ ok: true });
});

authRoutes.get("/me", async (c) => {
  const db = c.get("db");
  const user = await getSessionUser(db, c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  return c.json({ user: toSafeUser(user) });
});

authRoutes.patch("/profile", requireAuth, async (c) => {
  const db = c.get("db");
  const currentUser = c.get("user");
  const body = await c.req.json<ProfileUpdateInput>();

  const nama = body?.nama?.trim();
  const email = body?.email?.trim().toLowerCase();
  if (!nama || !email) {
    return c.json({ error: "Nama dan email wajib diisi" }, 400);
  }

  const [existing] = await db.select().from(users).where(eq(users.id, currentUser.id));
  if (!existing) return c.json({ error: "User tidak ditemukan" }, 404);

  const [emailOwner] = await db.select().from(users)
    .where(eq(users.email, email));
  if (emailOwner && emailOwner.id !== currentUser.id) {
    return c.json({ error: "Email sudah dipakai user lain" }, 409);
  }

  let passwordHash: string | undefined;
  const wantsPasswordChange = Boolean(body?.currentPassword || body?.newPassword);
  if (wantsPasswordChange) {
    if (!body?.currentPassword || !body?.newPassword) {
      return c.json({ error: "Password saat ini dan password baru wajib diisi" }, 400);
    }
    const validCurrent = await bcrypt.compare(body.currentPassword, existing.passwordHash);
    if (!validCurrent) {
      return c.json({ error: "Password saat ini tidak sesuai" }, 401);
    }
    passwordHash = await bcrypt.hash(body.newPassword, 10);
  }

  await db.update(users).set({
    nama,
    email,
    ...(passwordHash ? { passwordHash } : {}),
  }).where(eq(users.id, currentUser.id));

  const [updated] = await db.select().from(users).where(eq(users.id, currentUser.id));
  return c.json({ user: toSafeUser(updated) });
});
