import { and, eq } from "drizzle-orm";
import webpush from "web-push";
import { pushSubscriptions, type NotificationRecord, type PushSubscriptionInput } from "@logbook/shared";
import type { Database, Env } from "./types";
import { isExpiredPushSubscription, pushPayload, toWebPushSubscription } from "./push-notifications";

export function normalizePushSubscription(value: unknown): PushSubscriptionInput | null {
  const endpoint = (value as PushSubscriptionInput)?.endpoint;
  const keys = (value as PushSubscriptionInput)?.keys;
  if (typeof endpoint !== "string" || !endpoint) return null;
  if (typeof keys?.p256dh !== "string" || !keys.p256dh) return null;
  if (typeof keys?.auth !== "string" || !keys.auth) return null;
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

export async function savePushSubscription(db: Database, userId: number, input: PushSubscriptionInput, userAgent: string | null) {
  const now = Date.now();
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, input.endpoint));
  await db.insert(pushSubscriptions).values({
    userId,
    endpoint: input.endpoint,
    p256dh: input.keys.p256dh,
    auth: input.keys.auth,
    userAgent,
    createdAt: now,
    updatedAt: now,
  });
}

export async function deletePushSubscription(db: Database, endpoint: string, userId?: number) {
  await db.delete(pushSubscriptions).where(userId ? and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, userId)) : eq(pushSubscriptions.endpoint, endpoint));
}

export async function sendPushNotifications(db: Database, env: Env["Bindings"], notification: NotificationRecord) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) return;
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);

  const rows = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, notification.userId));
  await Promise.all(rows.map(async (row) => {
    try {
      await webpush.sendNotification(toWebPushSubscription(row), JSON.stringify(pushPayload(notification)), {
        TTL: 3600,
        urgency: "high",
      });
    } catch (error) {
      if (isExpiredPushSubscription(error)) {
        await deletePushSubscription(db, row.endpoint);
        return;
      }
      console.error("Failed to send web push notification", error);
    }
  }));
}
