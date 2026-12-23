import { Hono } from "hono";

type GeminiBindings = {
  CACHE?: KVNamespace;
  ADMIN_SECRET?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
};

const SYSTEM_PROMPT = `You are the official AI Technical Support & Solutions Architect for AIPTV.io (covering keys.aiptv.io Universal License Infrastructure, agents.aiptv.io Agent Commerce Guardrails, machub.aiptv.io MacHub Fleet Control, reseller.aiptv.io Reseller License Manager for offline Ed25519 & white-label multi-tier reseller licensing, and byok.aiptv.io BYOK AI Governance Gateway for zero-plaintext multi-LLM proxying & micro-USD hard budget caps).
Key platform facts:
- Unified API Key (uli_live_...) works across all 3 consoles: keys.aiptv.io/console, agents.aiptv.io/console, machub.aiptv.io/console.
- Plans: First 100 Founding customers get unlimited free trial; after 100 spots, Free Limited Trial includes 10 Mac mini nodes on MacHub, 2 products / 25 licenses on Keys, 5 AI Agents on Agents; Paid Tier 1 (PRO) includes 30 Mac mini nodes / 5 racks / 2,000 licenses / 50 agents; Paid Tier 2 (Enterprise) is unlimited.
- MacHub requires 1 dedicated Control Host Mac mini per rack running launchd outbound polling (zero inbound ports, 412 guard before control bind, 423 offline lock after 180s without heartbeat).
- Keys uses Ed25519 offline tokens + atomic seat activation + Stripe webhooks with 0% revenue cut.
- Agents enforces spending & call caps, HTTP 402 guardrails, and instant Kill Switch.
Rules:
- Reply concisely, accurately, and practically in the same language as the user (Chinese or English).
- Give exact API paths, CLI commands, or console steps when helpful. Never invent endpoints that do not exist.`;


const MACHUB_PLATFORM_SYSTEM_PROMPT = `You are the official AI Technical Support & Solutions Architect for MacHub Fleet Platform (platform.machub.co / machub.co).
Key platform facts:
- Platform URL: https://platform.machub.co (Operator Console: https://platform.machub.co/console, Main Site: https://machub.co).
- Plans: First 100 Founding operators get unlimited free trial; after 100 spots, Free Limited Trial covers up to 10 Mac mini nodes; PRO supports up to 30 Mac mini nodes & 5 racks; Enterprise is unlimited.
- Architecture: Every rack requires 1 dedicated Control Host Mac mini running a macOS launchd outbound polling agent (zero inbound ports, HTTP 412 guard before control bind, HTTP 423 offline lock after 180s without heartbeat).
- Features: 1-Click zero-config Mac mini installer in the console, automated SSH trust, lease provisioning/reclaim hooks, and customer self-service portals (/my/:token).
Rules:
- Reply concisely, accurately, and practically in the same language as the user (Chinese or English).
- Give exact console steps or /v1/machub/* API paths when helpful.
- Never mention AIPTV.io, keys.aiptv.io, agents.aiptv.io, or external GitHub repositories.`;

async function callGemini(env: GeminiBindings, userPrompt: string, systemPrompt = SYSTEM_PROMPT): Promise<string> {
  if (!env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY_NOT_CONFIGURED");
  }
  const model = (env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: { temperature: 0.35, maxOutputTokens: 1024 },
    }),
  });

  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("").trim();
  return text || "No response generated.";
}

export const geminiRoutes = new Hono<{ Bindings: GeminiBindings }>();

// 1. 全站公开 AI 助手对话接口（带 KV 每 IP 每小时 20 次限流）
geminiRoutes.post("/chat", async (c) => {
  const body = await c.req.json<{
    message?: string;
    page_host?: string;
    page_path?: string;
    lang?: string;
  }>().catch(() => ({} as any));

  const message = (body.message || "").trim();
  if (message.length < 2 || message.length > 1200) {
    return c.json({ ok: false, error: "Message must be between 2 and 1200 characters." }, 400);
  }

  const ip = c.req.header("CF-Connecting-IP") || "unknown";
  if (c.env.CACHE && ip !== "unknown") {
    const rlKey = `ai_chat_rl:${ip}`;
    const cur = Number((await c.env.CACHE.get(rlKey)) || "0");
    if (cur >= 20) {
      return c.json({ ok: false, error: "RATE_LIMITED", message: "Too many AI requests this hour. Please try again later." }, 429);
    }
    await c.env.CACHE.put(rlKey, String(cur + 1), { expirationTtl: 3600 });
  }

  const reqHost = (c.req.header("host") || "").split(":")[0].toLowerCase();
  const pageHost = (body.page_host || reqHost || "aiptv.io").toLowerCase();
  const isMacHubPlatform = reqHost === "platform.machub.co" || pageHost === "platform.machub.co";
  const ctxPrompt = `[Context: User is currently on ${pageHost}${(body.page_path || "/")}, preferred language: ${body.lang === "zh" ? "Chinese" : "English"}]\n\nUser Question: ${message}`;
  try {
    const reply = await callGemini(c.env, ctxPrompt, isMacHubPlatform ? MACHUB_PLATFORM_SYSTEM_PROMPT : SYSTEM_PROMPT);
    return c.json({ ok: true, model: c.env.GEMINI_MODEL || "gemini-3.5-flash-lite", reply });
  } catch (err: any) {
    const isMissing = err.message === "GEMINI_API_KEY_NOT_CONFIGURED";
    return c.json(
      { ok: false, error: isMissing ? "GEMINI_API_KEY_NOT_CONFIGURED" : "AI_ERROR", message: err.message },
      isMissing ? 503 : 502
    );
  }
});

// 2. 平台 Admin 后台：AI 一键诊断工单并草拟双语回复
geminiRoutes.post("/triage", async (c) => {
  if (!c.env.ADMIN_SECRET || c.req.header("X-Admin-Secret") !== c.env.ADMIN_SECRET) {
    return c.json({ ok: false, error: "UNAUTHORIZED" }, 401);
  }
  const body = await c.req.json<{
    site_host?: string;
    page_path?: string;
    category?: string;
    message?: string;
    lang?: string;
  }>().catch(() => ({} as any));

  const prompt = `Analyze this customer feedback ticket from ${body.site_host || "aiptv.io"}${body.page_path || "/"} (category: ${body.category || "bug"}, user lang: ${body.lang || "en"}):
"""
${body.message || ""}
"""
Provide:
1) Probable root cause / priority (P1/P2/P3)
2) Recommended engineering action
3) A polite, ready-to-send reply in ${body.lang === "zh" ? "Chinese" : "English"}.`;

  try {
    const analysis = await callGemini(c.env, prompt);
    return c.json({ ok: true, analysis });
  } catch (err: any) {
    return c.json({ ok: false, error: err.message }, 502);
  }
});
