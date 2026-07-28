import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import type { Env } from "./types";
import { authRoutes } from "./routes/auth";
import { logbookRoutes } from "./routes/logbook";
import { dashboardRoutes } from "./routes/dashboard";
import { adminRoutes } from "./routes/admin";
import { supervisorRoutes } from "./routes/supervisor";
import { attendanceRoutes } from "./routes/attendance";
import { adminTaskRoutes, studentTaskRoutes, supervisorTaskRoutes } from "./routes/tasks";
import { notificationRoutes } from "./routes/notifications";
export { NotificationHub } from "./notification-hub";

const app = new Hono<Env>();

app.use("*", logger());
app.use("*", cors({
  origin: (origin, c) => (c.env as Env["Bindings"])?.FRONTEND_URL || origin || "*",
  credentials: true,
}));

app.route("/api/auth", authRoutes);
app.route("/api/logbook", logbookRoutes);
app.route("/api/tasks", studentTaskRoutes);
app.route("/api/dashboard", dashboardRoutes);
app.route("/api/attendance", attendanceRoutes);
app.route("/api/notifications", notificationRoutes);
app.route("/api/admin/tasks", adminTaskRoutes);
app.route("/api/admin", adminRoutes);
app.route("/api/pembimbing/tasks", supervisorTaskRoutes);
app.route("/api/pembimbing", supervisorRoutes);

app.get("/api/health", (c) => c.json({ ok: true }));

export default app;
