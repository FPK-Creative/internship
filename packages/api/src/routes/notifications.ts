import { Hono } from "hono";
import type { Env } from "../types";
import { dbMiddleware } from "../db-middleware";
import { requireAuth } from "../middleware";
import { listNotifications, markAllNotificationsRead, markNotificationRead } from "../notifications";
import { deletePushSubscription, normalizePushSubscription, savePushSubscription } from "../push-service";

export const notificationRoutes = new Hono<Env>();

function parseId(param: string): number | null {
  const id = Number(param);
  return Number.isInteger(id) && id > 0 ? id : null;
}

notificationRoutes.use("*", dbMiddleware);
notificationRoutes.use("*", requireAuth);

notificationRoutes.get("/", async (c) => {
  const user = c.get("user");
  return c.json(await listNotifications(c.get("db"), user.id, c.req.query("page"), c.req.query("pageSize")));
});

notificationRoutes.get("/push/vapid-public-key", (c) => {
  if (!c.env.VAPID_PUBLIC_KEY) return c.json({ error: "Web Push belum dikonfigurasi" }, 503);
  return c.json({ publicKey: c.env.VAPID_PUBLIC_KEY });
});

notificationRoutes.post("/push/subscribe", async (c) => {
  const input = normalizePushSubscription(await c.req.json());
  if (!input) return c.json({ error: "Subscription tidak valid" }, 400);
  await savePushSubscription(c.get("db"), c.get("user").id, input, c.req.header("User-Agent") ?? null);
  return c.json({ ok: true });
});

notificationRoutes.delete("/push/subscribe", async (c) => {
  const input = normalizePushSubscription(await c.req.json());
  if (!input) return c.json({ error: "Subscription tidak valid" }, 400);
  await deletePushSubscription(c.get("db"), input.endpoint, c.get("user").id);
  return c.json({ ok: true });
});

notificationRoutes.patch("/read-all", async (c) => {
  await markAllNotificationsRead(c.get("db"), c.get("user").id);
  return c.json({ ok: true });
});

notificationRoutes.patch("/:id/read", async (c) => {
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "ID notifikasi tidak valid" }, 400);
  const notification = await markNotificationRead(c.get("db"), c.get("user").id, id);
  if (!notification) return c.json({ error: "Notifikasi tidak ditemukan" }, 404);
  return c.json({ notification });
});

notificationRoutes.get("/live", async (c) => {
  if (c.req.header("Upgrade") !== "websocket") return c.text("Expected WebSocket", 426);
  return c.env.NOTIFICATION_HUB.getByName(`user:${c.get("user").id}`).fetch(c.req.raw);
});
