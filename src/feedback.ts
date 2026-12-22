import { Hono } from "hono";

type FeedbackBindings = {
  DB: D1Database;
  ADMIN_SECRET?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  FEEDBACK_NOTIFY_EMAIL?: string;
};

const ALLOWED_CATEGORIES = new Set(["bug", "feature", "onboarding", "billing", "other"]);

export const feedbackRoutes = new Hono<{ Bindings: FeedbackBindings }>();

// 1. 公开提交问题反馈（全站 *.aiptv.io 通用）
feedbackRoutes.post("/", async (c) => {
  const body = await c.req.json<{
    category?: string;
    contact?: string;
    message?: string;
    site_host?: string;
    page_path?: string;
    lang?: string;
  }>().catch(() => ({} as any));

  const message = (body.message || "").trim();
  if (message.length < 4 || message.length > 2500) {
    return c.json({ ok: false, error: "Message must be between 4 and 2500 characters." }, 400);
  }

  const category = ALLOWED_CATEGORIES.has(body.category || "") ? String(body.category) : "bug";
  const contact = (body.contact || "").trim().slice(0, 180) || null;
  const hostHeader = (c.req.header("host") || "aiptv.io").split(":")[0].toLowerCase();
  const siteHost = (body.site_host || hostHeader).trim().slice(0, 120);
  const pagePath = (body.page_path || "/").trim().slice(0, 200);
  const lang = body.lang === "zh" ? "zh" : "en";
  const userAgent = (c.req.header("user-agent") || "").slice(0, 240);
  const id = `fb_${crypto.randomUUID().slice(0, 8)}`;

  await c.env.DB.prepare(
    `INSERT INTO feedback_tickets (id, site_host, page_path, category, contact, message, lang, user_agent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, siteHost, pagePath, category, contact, message, lang, userAgent).run();

  if (c.env.RESEND_API_KEY && c.env.FEEDBACK_NOTIFY_EMAIL) {
    const fromAddr = c.env.RESEND_FROM || "AIPTV Feedback <ops@aiptv.io>";
    const html = [
      `<h3>New Feedback Ticket: ${id}</h3>`, `<p><strong>Page:</strong> ${siteHost}${pagePath} (${lang})</p>`,
      `<p><strong>Category:</strong> ${category}</p>`, `<p><strong>Contact:</strong> ${contact || "Anonymous"}</p>`,
      `<pre>${message.replace(/</g, "&lt;")}</pre>`, ].join(""); c.executionCtx.waitUntil( fetch("https://api.resend.com/emails", { method: "POST", headers: { "Authorization": `Bearer ${c.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddr,
          to: [c.env.FEEDBACK_NOTIFY_EMAIL],
          subject: `[Feedback ${id}]${siteHost}${pagePath} (${category})`,
          html,
        }),
      }).catch(() => {})
    );
  }

  return c.json({ ok: true, ticket_id: id, status: "open" });
});

// 2. 管理员查询全部工单列表
feedbackRoutes.get("/admin", async (c) => {
  if (!c.env.ADMIN_SECRET || c.req.header("X-Admin-Secret") !== c.env.ADMIN_SECRET) {
    return c.json({ ok: false, error: "UNAUTHORIZED" }, 401);
  }
  const rows = await c.env.DB.prepare(
    `SELECT id, site_host, page_path, category, contact, message, lang, status, created_at
     FROM feedback_tickets ORDER BY created_at DESC LIMIT 100`
  ).all();

  return c.json({
    ok: true,
    count: (rows.results || []).length,
    tickets: rows.results || [],
  });
});
