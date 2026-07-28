import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { notifications, type NotificationRecord } from "@logbook/shared";
import type { Database, Env } from "./types";
import type { NotificationHub } from "./notification-hub";
import { paginateArray } from "./pagination";
import { sendPushNotifications } from "./push-service";
export {
  logbookReviewedNotification,
  logbookSubmittedNotification,
  taskAssignedNotification,
  taskStatusChangedNotification,
} from "./notification-events";

type NotificationInput = Omit<NotificationRecord, "id" | "readAt" | "createdAt">;

export async function createNotification(db: Database, env: Env["Bindings"], input: NotificationInput | null) {
  if (!input) return null;
  const now = Date.now();
  const [created] = await db.insert(notifications).values({ ...input, readAt: null, createdAt: now }).returning();
  const record = created as NotificationRecord;
  const hub = env.NOTIFICATION_HUB?.getByName(`user:${record.userId}`) as DurableObjectStub<NotificationHub> | undefined;
  await hub?.broadcast(record);
  await sendPushNotifications(db, env, record);
  return record;
}

export async function listNotifications(db: Database, userId: number, page?: string, pageSize?: string) {
  const [rows, unread] = await Promise.all([
    db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt)),
    db.select({ count: sql<number>`count(*)` }).from(notifications).where(and(eq(notifications.userId, userId), isNull(notifications.readAt))),
  ]);
  const paged = paginateArray(rows as NotificationRecord[], { page, pageSize });
  return { notifications: paged.items, unreadCount: Number(unread[0]?.count ?? 0), page: paged.page, pageSize: paged.pageSize, total: paged.total, totalPages: paged.totalPages };
}

export async function markNotificationRead(db: Database, userId: number, id: number) {
  const now = Date.now();
  const [updated] = await db.update(notifications).set({ readAt: now }).where(and(eq(notifications.id, id), eq(notifications.userId, userId))).returning();
  if (!updated) return null;
  return updated as NotificationRecord;
}

export async function markAllNotificationsRead(db: Database, userId: number) {
  await db.update(notifications).set({ readAt: Date.now() }).where(eq(notifications.userId, userId));
}
