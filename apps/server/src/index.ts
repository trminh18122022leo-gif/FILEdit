import { Hono } from "hono";

/**
 * FILEdit API Gateway (Phase 3 skeleton).
 * Stateless gateway — delegates heavy processing to Modal (primary) / AWS Lambda Arm64 (fallback).
 */
export const app = new Hono();

app.get("/healthz", (c) =>
  c.json({
    ok: true,
    service: "filedit-server",
    phase: 0,
    timestamp: new Date().toISOString(),
  })
);

app.post("/v1/jobs", (c) =>
  c.json(
    {
      error: "NOT_IMPLEMENTED",
      message: "Server fallback workers are scheduled for Phase 3.",
    },
    501
  )
);

app.get("/v1/jobs/:id", (c) =>
  c.json(
    {
      id: c.req.param("id"),
      error: "NOT_IMPLEMENTED",
      message: "Server fallback workers are scheduled for Phase 3.",
    },
    501
  )
);

app.delete("/v1/jobs/:id", (c) =>
  c.json(
    {
      id: c.req.param("id"),
      error: "NOT_IMPLEMENTED",
      message: "Server fallback workers are scheduled for Phase 3.",
    },
    501
  )
);

app.post("/v1/internal/cleanup-expired", (c) => {
  const expectedSecret = process.env["CRON_SECRET"];
  const auth = c.req.header("authorization") ?? "";
  if (!expectedSecret || auth !== `Bearer ${expectedSecret}`) {
    return c.json({ error: "UNAUTHORIZED" }, 401);
  }
  return c.json({ ok: true, cleaned: 0, phase: 0 });
});

export default app;
