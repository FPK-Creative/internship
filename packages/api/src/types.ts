import type { SafeUser } from "@logbook/shared";
import type { createDb } from "./db";

export type Database = ReturnType<typeof createDb>;

export type Env = {
  Bindings: {
    DB: D1Database;
    FRONTEND_URL: string;
  };
  Variables: {
    user: SafeUser;
    db: Database;
  };
};
