import type { SafeUser } from "@logbook/shared";
import type { createDb } from "./db";
import type { NotificationHub } from "./notification-hub";

export type Database = ReturnType<typeof createDb>;

export type Env = {
  Bindings: {
    DB: D1Database;
    FRONTEND_URL: string;
    NOTIFICATION_HUB: DurableObjectNamespace<NotificationHub>;
    VAPID_PUBLIC_KEY?: string;
    VAPID_PRIVATE_KEY?: string;
    VAPID_SUBJECT?: string;
  };
  Variables: {
    user: SafeUser;
    db: Database;
  };
};
