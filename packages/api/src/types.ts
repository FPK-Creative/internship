import type { SafeUser } from "@logbook/shared";
import type { createDb } from "./db";
import type { NotificationHub } from "./notification-hub";

export type Database = ReturnType<typeof createDb>;

export type Env = {
  Bindings: {
    DB: D1Database;
    FRONTEND_URL: string;
    NOTIFICATION_HUB: DurableObjectNamespace<NotificationHub>;
  };
  Variables: {
    user: SafeUser;
    db: Database;
  };
};
