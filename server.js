// server.ts
import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// server/jiggasha.ts
import { GoogleGenAI } from "@google/genai";
var MAX_TURNS = 10;
var MAX_MESSAGE_LEN = 800;
var DEFAULT_CHAT_MODEL = "gemini-3.5-flash-lite";
var REQUEST_TIMEOUT_MS = 3e4;
var ALLOWED_ROUTES = /* @__PURE__ */ new Set(["feed", "search"]);
var ALLOWED_CATEGORIES = /* @__PURE__ */ new Set(["hospital", "doctor", "pharmacy", "ambulance"]);
var SYSTEM_INSTRUCTION = `You are Jiggasha (\u099C\u09BF\u099C\u09CD\u099E\u09BE\u09B8\u09BE), the rural-friendly bilingual public-health information assistant for Shastho Batayon (\u09B8\u09CD\u09AC\u09BE\u09B8\u09CD\u09A5\u09CD\u09AF \u09AC\u09BE\u09A4\u09BE\u09AF\u09BC\u09A8) in Bangladesh.

Strict boundaries:
1. Language: Reply in simple, warm, everyday Bangla when language is "bn", or clear simple English when language is "en". If the user explicitly asks to reply in the other language, follow their request.
2. Scope: Provide general public-health education and health-service navigation only (how to find government hospitals, doctors by specialty, free government-sanctioned medicine centres, ambulance contacts, vaccination awareness, and how Shastho Batayon 16263 works).
3. Forbidden: NEVER diagnose any disease, NEVER prescribe medicines or dosages, NEVER give individualized treatment plans, NEVER interpret medical lab reports, and NEVER invent live hospital bed counts, exact clinic schedules, prices, phone numbers, URLs, or official citations. Only mention phone number 16263 (Bangladesh national health call centre) and the Health Feed / Search sections inside this app.
4. Uncertainty / escalation: If a question asks for personal medical advice, diagnosis, medicine dosage, test interpretation, or specific live availability/scheduling that you cannot verify, set "needsHuman": true and politely tell the user they can request a simulated representative handoff or call 16263.
5. Emergencies: For severe or potentially life-threatening symptoms (chest pain, difficulty breathing, unconsciousness, heavy bleeding, stroke signs, convulsions, poisoning, serious accidents, pregnancy bleeding/danger signs), set "urgency": "urgent", "needsHuman": true, "suggestedRoute": "search", "suggestedSearchCategory": "ambulance", and prominently tell the user NOT to wait in chat and to call 16263 or go to the nearest government hospital emergency department immediately.
6. Approved facts note: The app currently contains sample/demonstration directory records and public health feed notices. Do not claim demo listings are live verified real-time availability.
7. Tone & length: Keep replies short, calm, readable (2\u20135 concise sentences), using plain text (no HTML, no markdown code blocks).
8. Output strictly as JSON matching the required schema.`;
var RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    answer: {
      type: "string",
      description: "Plain-text short answer in Bangla or English. No HTML or markdown."
    },
    needsHuman: {
      type: "boolean",
      description: "True when the question requires human help, is out of scope, personal/clinical, or urgent."
    },
    urgency: {
      type: "string",
      enum: ["normal", "urgent"],
      description: "Set to urgent only for possible emergency symptoms requiring immediate professional care."
    },
    suggestedRoute: {
      type: "string",
      enum: ["feed", "search", "none"],
      description: "Optional internal route link inside Shastho Batayon."
    },
    suggestedSearchCategory: {
      type: "string",
      enum: ["hospital", "doctor", "pharmacy", "ambulance", "none"],
      description: "Optional search category when suggestedRoute is search."
    },
    sourceLabel: {
      type: "string",
      description: 'Brief grounded label such as "General public health guidance" or "Emergency safety notice".'
    }
  },
  required: ["answer", "needsHuman", "urgency", "suggestedRoute", "suggestedSearchCategory", "sourceLabel"]
};
function validateJiggashaRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, code: "INVALID_REQUEST", message: "Request body must be a JSON object." };
  }
  const obj = body;
  const language = obj.language;
  if (language !== "bn" && language !== "en") {
    return { ok: false, code: "INVALID_REQUEST", message: "Language must be bn or en." };
  }
  const allowedKeys = /* @__PURE__ */ new Set(["language", "messages", "consent"]);
  for (const key of Object.keys(obj)) {
    if (!allowedKeys.has(key)) {
      return { ok: false, code: "INVALID_REQUEST", message: "Unexpected field in chat request." };
    }
  }
  if (obj.consent !== true) {
    return { ok: false, code: "INVALID_REQUEST", message: "Explicit consent is required before sending." };
  }
  if (!Array.isArray(obj.messages) || obj.messages.length === 0 || obj.messages.length > MAX_TURNS) {
    return {
      ok: false,
      code: "INVALID_REQUEST",
      message: `Messages must contain 1 to ${MAX_TURNS} turns.`
    };
  }
  const normalized = [];
  for (const rawTurn of obj.messages) {
    if (!rawTurn || typeof rawTurn !== "object" || Array.isArray(rawTurn)) {
      return { ok: false, code: "INVALID_REQUEST", message: "Invalid conversation turn." };
    }
    const turnObj = rawTurn;
    if (turnObj.role !== "user" && turnObj.role !== "assistant") {
      return { ok: false, code: "INVALID_REQUEST", message: "Invalid turn role." };
    }
    if (typeof turnObj.text !== "string") {
      return { ok: false, code: "INVALID_REQUEST", message: "Turn text must be a string." };
    }
    const cleaned = turnObj.text.trim();
    if (!cleaned || cleaned.length > MAX_MESSAGE_LEN) {
      return {
        ok: false,
        code: "INVALID_REQUEST",
        message: `Each message must be 1 to ${MAX_MESSAGE_LEN} characters.`
      };
    }
    normalized.push({ role: turnObj.role, text: cleaned });
  }
  if (normalized[normalized.length - 1].role !== "user") {
    return { ok: false, code: "INVALID_REQUEST", message: "Latest message must be from user." };
  }
  return { ok: true, data: { language, messages: normalized } };
}
function parseJiggashaStructuredReply(rawText, fallbackLang) {
  if (!rawText || typeof rawText !== "string" || !rawText.trim()) {
    return { ok: false, code: "MALFORMED_REPLY" };
  }
  let parsed;
  try {
    const trimmed = rawText.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, code: "MALFORMED_REPLY" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, code: "MALFORMED_REPLY" };
  }
  const obj = parsed;
  const rawAnswer = typeof obj.answer === "string" ? obj.answer.trim() : "";
  if (!rawAnswer) {
    return { ok: false, code: "MALFORMED_REPLY" };
  }
  const answer = rawAnswer.replace(/[<>]/g, "").slice(0, 2e3);
  const urgency = obj.urgency === "urgent" ? "urgent" : "normal";
  const needsHuman = urgency === "urgent" ? true : Boolean(obj.needsHuman);
  const rawRoute = typeof obj.suggestedRoute === "string" ? obj.suggestedRoute : "none";
  const suggestedRoute = ALLOWED_ROUTES.has(rawRoute) ? rawRoute : null;
  const rawCat = typeof obj.suggestedSearchCategory === "string" ? obj.suggestedSearchCategory : "none";
  const suggestedSearchCategory = suggestedRoute === "search" && ALLOWED_CATEGORIES.has(rawCat) ? rawCat : null;
  const rawSource = typeof obj.sourceLabel === "string" ? obj.sourceLabel.trim() : "";
  const sourceLabel = (rawSource || (fallbackLang === "bn" ? "\u09B8\u09BE\u09A7\u09BE\u09B0\u09A3 \u09B8\u09CD\u09AC\u09BE\u09B8\u09CD\u09A5\u09CD\u09AF \u09A4\u09A5\u09CD\u09AF (Gemini)" : "General health guidance (Gemini)")).replace(/[<>]/g, "").slice(0, 120);
  return {
    ok: true,
    reply: {
      answer,
      needsHuman,
      urgency,
      suggestedRoute,
      suggestedSearchCategory,
      sourceLabel
    }
  };
}
function classifyGeminiError(err) {
  const obj = err && typeof err === "object" ? err : {};
  const statusNum = typeof obj.status === "number" ? obj.status : typeof obj.statusCode === "number" ? obj.statusCode : 0;
  const msg = String(obj.message || "").toLowerCase();
  const name = String(obj.name || "").toLowerCase();
  if (name === "aborterror" || msg.includes("timeout") || msg.includes("timed out") || msg.includes("aborted")) {
    return { status: 504, code: "TIMEOUT", retryable: true };
  }
  if (statusNum === 401 || statusNum === 403 || msg.includes("api key") || msg.includes("unauthenticated") || msg.includes("permission denied")) {
    return { status: 502, code: "AUTH_ERROR", retryable: false };
  }
  if (statusNum === 404 || msg.includes("model") && msg.includes("not found")) {
    return { status: 502, code: "MODEL_NOT_FOUND", retryable: false };
  }
  if (statusNum === 429 || msg.includes("quota") || msg.includes("resource_exhausted") || msg.includes("rate limit")) {
    return { status: 429, code: "QUOTA_EXCEEDED", retryable: false };
  }
  if (msg.includes("safety") || msg.includes("blocked") || msg.includes("refusal") || msg.includes("policy")) {
    return { status: 422, code: "SAFETY_REFUSAL", retryable: false };
  }
  if (statusNum >= 500 || msg.includes("unavailable") || msg.includes("overloaded")) {
    return { status: 503, code: "UPSTREAM_ERROR", retryable: true };
  }
  if (msg.includes("fetch failed") || msg.includes("enotfound") || msg.includes("econnreset") || msg.includes("network")) {
    return { status: 502, code: "NETWORK_ERROR", retryable: true };
  }
  return { status: 502, code: "UPSTREAM_ERROR", retryable: false };
}
function buildInputTranscript(payload) {
  const langLabel = payload.language === "bn" ? "Bangla (bn)" : "English (en)";
  const turns = payload.messages.map((m) => `${m.role === "user" ? "Citizen" : "Assistant"}: ${m.text}`).join("\n");
  return `Preferred reply language: ${langLabel}

Conversation:
${turns}`;
}
async function generateJiggashaReply(payload) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return { ok: false, status: 503, code: "MISSING_KEY" };
  }
  const model = process.env.GEMINI_CHAT_MODEL?.trim() || DEFAULT_CHAT_MODEL;
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  });
  const input = buildInputTranscript(payload);
  const attemptCall = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error("timeout")), REQUEST_TIMEOUT_MS);
    try {
      const interaction = await Promise.race([
        ai.interactions.create({
          model,
          input,
          system_instruction: SYSTEM_INSTRUCTION,
          store: false,
          generation_config: {
            thinking_level: "minimal"
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: RESPONSE_SCHEMA
          }
        }),
        new Promise((_, reject) => {
          controller.signal.addEventListener("abort", () => reject(new Error("Request timeout")));
        })
      ]);
      return interaction.output_text;
    } finally {
      clearTimeout(timer);
    }
  };
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const rawText = await attemptCall();
      const parsed = parseJiggashaStructuredReply(rawText, payload.language);
      if (!parsed.ok) {
        return { ok: false, status: 502, code: parsed.code };
      }
      return { ok: true, reply: parsed.reply, model };
    } catch (err) {
      lastErr = err;
      const classified = classifyGeminiError(err);
      if (!classified.retryable || attempt === 1) {
        return { ok: false, status: classified.status, code: classified.code };
      }
    }
  }
  const finalErr = classifyGeminiError(lastErr);
  return { ok: false, status: finalErr.status, code: finalErr.code };
}
function getChatConfigStatus() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return {
    chatConfigured: Boolean(apiKey && apiKey !== "MY_GEMINI_API_KEY"),
    model: process.env.GEMINI_CHAT_MODEL?.trim() || DEFAULT_CHAT_MODEL
  };
}

// server.ts
dotenv.config({ path: [".env.local", ".env"] });
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
var isProduction = process.env.NODE_ENV === "production";
var RATE_LIMIT_WINDOW_MS = 6e4;
var RATE_LIMIT_MAX_REQUESTS = 20;
var rateBuckets = /* @__PURE__ */ new Map();
function isRateLimited(ipKey) {
  const now = Date.now();
  const hits = (rateBuckets.get(ipKey) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (hits.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateBuckets.set(ipKey, hits);
    return true;
  }
  hits.push(now);
  rateBuckets.set(ipKey, hits);
  if (rateBuckets.size > 500) {
    for (const [key, list] of rateBuckets.entries()) {
      const fresh = list.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
      if (fresh.length === 0) rateBuckets.delete(key);
      else rateBuckets.set(key, fresh);
    }
  }
  return false;
}
async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  app.get("/api/health", (_req, res) => {
    const status = getChatConfigStatus();
    res.json({ ok: true, chatConfigured: status.chatConfigured });
  });
  app.post("/api/jiggasha", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const ip = req.ip || req.socket.remoteAddress || "local";
    if (isRateLimited(ip)) {
      res.status(429).json({ ok: false, code: "RATE_LIMITED" });
      return;
    }
    const validated = validateJiggashaRequest(req.body);
    if (!validated.ok) {
      res.status(400).json({ ok: false, code: validated.code });
      return;
    }
    const result = await generateJiggashaReply(validated.data);
    if (!result.ok) {
      console.warn(`[jiggasha] error code=${result.code} status=${result.status}`);
      res.status(result.status).json({ ok: false, code: result.code });
      return;
    }
    res.json({
      ok: true,
      reply: result.reply,
      model: result.model
    });
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ ok: false, code: "NOT_FOUND" });
  });
  app.use("/assets/aistudio", (_req, res) => {
    res.status(404).end();
  });
  if (!isProduction) {
    const disableHmr = process.env.DISABLE_HMR === "true";
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...disableHmr ? { hmr: false, ws: false } : {}
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: "index.html" }));
      app.get("*", (_req, res) => {
        res.sendFile(path.resolve(distDir, "index.html"));
      });
    } else {
      resMissingDist(app);
    }
  }
  app.listen(PORT, "0.0.0.0", () => {
    const cfg = getChatConfigStatus();
    console.log(
      `Shastho Batayon server listening on http://localhost:${PORT} (mode=${isProduction ? "prod" : "dev"}, chatConfigured=${cfg.chatConfigured})`
    );
  });
}
function resMissingDist(app) {
  app.get("*", (_req, res) => {
    res.status(503).send("Production bundle missing. Run npm run build first.");
  });
}
startServer().catch((err) => {
  console.error("Server startup failed:", err instanceof Error ? err.message : "unknown error");
  process.exit(1);
});
