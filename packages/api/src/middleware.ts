import { createMiddleware } from "hono/factory";
import type { Env } from "./types";
import { getSessionUser, toSafeUser } from "./auth";

export const requireAuth = createMiddleware<Env>(async (c, next) => {
  const db = c.get("db");
  const user = await getSessionUser(db, c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  c.set("user", toSafeUser(user));
  await next();
});

export const requireRole = (role: string) =>
  createMiddleware<Env>(async (c, next) => {
    const user = c.get("user");
    if (user.peran !== role) return c.json({ error: "Forbidden" }, 403);
    await next();
  });

export const requireAnyRole = (...roles: string[]) =>
  createMiddleware<Env>(async (c, next) => {
    const user = c.get("user");
    if (!roles.includes(user.peran)) return c.json({ error: "Forbidden" }, 403);
    await next();
  });
