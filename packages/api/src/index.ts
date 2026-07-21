import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import type { Env } from "./types";
import { authRoutes } from "./routes/auth";
import { logbookRoutes } from "./routes/logbook";
import { dashboardRoutes } from "./routes/dashboard";

const app = new Hono<Env>();

app.use("*", logger());
app.use("*", cors({
  origin: (origin, c) => (c.env as Env["Bindings"])?.FRONTEND_URL || origin || "*",
  credentials: true,
}));

app.route("/api/auth", authRoutes);
app.route("/api/logbook", logbookRoutes);
app.route("/api/dashboard", dashboardRoutes);

app.get("/api/health", (c) => c.json({ ok: true }));

export default app;
