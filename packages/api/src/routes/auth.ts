import { Hono } from "hono";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { users } from "@logbook/shared";
import type { Env } from "../types";
import { createSession, getSessionUser, destroySession, toSafeUser } from "../auth";
import { dbMiddleware } from "../db-middleware";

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
