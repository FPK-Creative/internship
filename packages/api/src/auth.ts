import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { Context } from "hono";
import { eq, and, gt } from "drizzle-orm";
import { sessions, users } from "@logbook/shared";
import type { SafeUser } from "@logbook/shared";
import type { Database } from "./types";

const SESSION_COOKIE = "session";
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;

function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function createSession(db: Database, userId: number, c: Context) {
  const token = generateToken();
  const expiresAt = Date.now() + SESSION_DURATION;
  await db.insert(sessions).values({ id: token, userId, expiresAt });

  const isDev = (c.env as any)?.FRONTEND_URL?.includes?.("localhost");
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: !isDev,
    sameSite: isDev ? "Lax" : "None",
    path: "/",
    maxAge: SESSION_DURATION / 1000,
  });
}

export async function getSessionUser(db: Database, c: Context) {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return null;
  const [row] = await db
    .select()
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.id, token), gt(sessions.expiresAt, Date.now())));
  return row?.users ?? null;
}

export function destroySession(c: Context) {
  deleteCookie(c, SESSION_COOKIE);
}

export function toSafeUser(u: typeof users.$inferSelect): SafeUser {
  return {
    id: u.id,
    nama: u.nama,
    email: u.email,
    peran: u.peran as SafeUser["peran"],
    sekolah: u.sekolah,
    perusahaan: u.perusahaan,
  };
}
