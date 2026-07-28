import type { NotificationRecord } from "@logbook/shared";

export type PushSubscriptionRow = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

export function toWebPushSubscription(row: PushSubscriptionRow) {
  return {
    endpoint: row.endpoint,
    keys: {
      p256dh: row.p256dh,
      auth: row.auth,
    },
  };
}

export function pushPayload(notification: Pick<NotificationRecord, "title" | "body" | "href">) {
  return {
    title: notification.title,
    body: notification.body,
    href: notification.href ?? "/",
  };
}

export function isExpiredPushSubscription(error: unknown) {
  const statusCode = (error as { statusCode?: number })?.statusCode;
  return statusCode === 404 || statusCode === 410;
}
