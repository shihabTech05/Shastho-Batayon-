import { GoogleGenAI } from '@google/genai';

export type ChatLanguage = 'bn' | 'en';
export type SafeSuggestedRoute = 'feed' | 'search' | null;
export type SafeSearchCategory = 'hospital' | 'doctor' | 'pharmacy' | 'ambulance' | null;

export type JiggashaErrorCode =
  | 'INVALID_REQUEST'
  | 'RATE_LIMITED'
  | 'MISSING_KEY'
  | 'AUTH_ERROR'
  | 'MODEL_NOT_FOUND'
  | 'QUOTA_EXCEEDED'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'SAFETY_REFUSAL'
  | 'MALFORMED_REPLY'
  | 'UPSTREAM_ERROR';

export interface JiggashaTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface JiggashaRequestPayload {
  language: ChatLanguage;
  messages: JiggashaTurn[];
}

export interface JiggashaStructuredReply {
  answer: string;
  needsHuman: boolean;
  urgency: 'normal' | 'urgent';
  suggestedRoute: SafeSuggestedRoute;
  suggestedSearchCategory: SafeSearchCategory;
  sourceLabel: string;
}

const MAX_TURNS = 10;
const MAX_MESSAGE_LEN = 800;
const DEFAULT_CHAT_MODEL = 'gemini-3.5-flash-lite';
const REQUEST_TIMEOUT_MS = 25000;

const ALLOWED_ROUTES = new Set(['feed', 'search']);
const ALLOWED_CATEGORIES = new Set(['hospital', 'doctor', 'pharmacy', 'ambulance']);

const SYSTEM_INSTRUCTION = `You are Jiggasha (জিজ্ঞাসা), the rural-friendly bilingual public-health information assistant for Shastho Batayon (স্বাস্থ্য বাতায়ন) in Bangladesh.

Strict boundaries:
1. Language: Reply in simple, warm, everyday Bangla when language is "bn", or clear simple English when language is "en". If the user explicitly asks to reply in the other language, follow their request.
2. Scope: Provide general public-health education and health-service navigation only (how to find government hospitals, doctors by specialty, free government-sanctioned medicine centres, ambulance contacts, vaccination awareness, and how Shastho Batayon 16263 works).
3. Forbidden: NEVER diagnose any disease, NEVER prescribe medicines or dosages, NEVER give individualized treatment plans, NEVER interpret medical lab reports, and NEVER invent live hospital bed counts, exact clinic schedules, prices, phone numbers, URLs, or official citations. Only mention phone number 16263 (Bangladesh national health call centre) and the Health Feed / Search sections inside this app.
4. Uncertainty / escalation: If a question asks for personal medical advice, diagnosis, medicine dosage, test interpretation, or specific live availability/scheduling that you cannot verify, set "needsHuman": true and politely tell the user they can request a simulated representative handoff or call 16263.
5. Emergencies: For severe or potentially life-threatening symptoms (chest pain, difficulty breathing, unconsciousness, heavy bleeding, stroke signs, convulsions, poisoning, serious accidents, pregnancy bleeding/danger signs), set "urgency": "urgent", "needsHuman": true, "suggestedRoute": "search", "suggestedSearchCategory": "ambulance", and prominently tell the user NOT to wait in chat and to call 16263 or go to the nearest government hospital emergency department immediately.
6. Approved facts note: The app currently contains sample/demonstration directory records and public health feed notices. Do not claim demo listings are live verified real-time availability.
7. Tone & length: Keep replies short, calm, readable (2–5 concise sentences), using plain text (no HTML, no markdown code blocks).
8. Output strictly as JSON matching the required schema.`;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    answer: {
      type: 'string',
      description: 'Plain-text short answer in Bangla or English. No HTML or markdown.',
    },
    needsHuman: {
      type: 'boolean',
      description: 'True when the question requires human help, is out of scope, personal/clinical, or urgent.',
    },
    urgency: {
      type: 'string',
      enum: ['normal', 'urgent'],
      description: 'Set to urgent only for possible emergency symptoms requiring immediate professional care.',
    },
    suggestedRoute: {
      type: 'string',
      enum: ['feed', 'search', 'none'],
      description: 'Optional internal route link inside Shastho Batayon.',
    },
    suggestedSearchCategory: {
      type: 'string',
      enum: ['hospital', 'doctor', 'pharmacy', 'ambulance', 'none'],
      description: 'Optional search category when suggestedRoute is search.',
    },
    sourceLabel: {
      type: 'string',
      description: 'Brief grounded label such as "General public health guidance" or "Emergency safety notice".',
    },
  },
  required: ['answer', 'needsHuman', 'urgency', 'suggestedRoute', 'suggestedSearchCategory', 'sourceLabel'],
};

export function validateJiggashaRequest(
  body: unknown
): { ok: true; data: JiggashaRequestPayload } | { ok: false; code: JiggashaErrorCode; message: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, code: 'INVALID_REQUEST', message: 'Request body must be a JSON object.' };
  }
  const obj = body as Record<string, unknown>;
  const language = obj.language;
  if (language !== 'bn' && language !== 'en') {
    return { ok: false, code: 'INVALID_REQUEST', message: 'Language must be bn or en.' };
  }

  // Strictly reject unexpected profile/document/PII keys
  const allowedKeys = new Set(['language', 'messages', 'consent']);
  for (const key of Object.keys(obj)) {
    if (!allowedKeys.has(key)) {
      return { ok: false, code: 'INVALID_REQUEST', message: 'Unexpected field in chat request.' };
    }
  }

  if (!Array.isArray(obj.messages) || obj.messages.length === 0 || obj.messages.length > MAX_TURNS) {
    return {
      ok: false,
      code: 'INVALID_REQUEST',
      message: `Messages must contain 1 to ${MAX_TURNS} turns.`,
    };
  }

  const normalized: JiggashaTurn[] = [];
  for (const rawTurn of obj.messages) {
    if (!rawTurn || typeof rawTurn !== 'object' || Array.isArray(rawTurn)) {
      return { ok: false, code: 'INVALID_REQUEST', message: 'Invalid conversation turn.' };
    }
    const turnObj = rawTurn as Record<string, unknown>;
    if (turnObj.role !== 'user' && turnObj.role !== 'assistant') {
      return { ok: false, code: 'INVALID_REQUEST', message: 'Invalid turn role.' };
    }
    if (typeof turnObj.text !== 'string') {
      return { ok: false, code: 'INVALID_REQUEST', message: 'Turn text must be a string.' };
    }
    const cleaned = turnObj.text.trim();
    if (!cleaned || cleaned.length > MAX_MESSAGE_LEN) {
      return {
        ok: false,
        code: 'INVALID_REQUEST',
        message: `Each message must be 1 to ${MAX_MESSAGE_LEN} characters.`,
      };
    }
    normalized.push({ role: turnObj.role, text: cleaned });
  }

  if (normalized[normalized.length - 1].role !== 'user') {
    return { ok: false, code: 'INVALID_REQUEST', message: 'Latest message must be from user.' };
  }

  return { ok: true, data: { language, messages: normalized } };
}

export function parseJiggashaStructuredReply(
  rawText: string | undefined | null,
  fallbackLang: ChatLanguage
): { ok: true; reply: JiggashaStructuredReply } | { ok: false; code: JiggashaErrorCode } {
  if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, code: 'MALFORMED_REPLY' };
  }

  let parsed: unknown;
  try {
    // Strip accidental markdown code fences if ever returned
    const trimmed = rawText.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, code: 'MALFORMED_REPLY' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, code: 'MALFORMED_REPLY' };
  }

  const obj = parsed as Record<string, unknown>;
  const rawAnswer = typeof obj.answer === 'string' ? obj.answer.trim() : '';
  if (!rawAnswer) {
    return { ok: false, code: 'MALFORMED_REPLY' };
  }

  // Strip any unexpected HTML tags defensively
  const answer = rawAnswer.replace(/[<>]/g, '').slice(0, 2000);
  const urgency: 'normal' | 'urgent' = obj.urgency === 'urgent' ? 'urgent' : 'normal';
  const needsHuman = urgency === 'urgent' ? true : Boolean(obj.needsHuman);

  const rawRoute = typeof obj.suggestedRoute === 'string' ? obj.suggestedRoute : 'none';
  const suggestedRoute: SafeSuggestedRoute = ALLOWED_ROUTES.has(rawRoute)
    ? (rawRoute as SafeSuggestedRoute)
    : null;

  const rawCat = typeof obj.suggestedSearchCategory === 'string' ? obj.suggestedSearchCategory : 'none';
  const suggestedSearchCategory: SafeSearchCategory =
    suggestedRoute === 'search' && ALLOWED_CATEGORIES.has(rawCat)
      ? (rawCat as SafeSearchCategory)
      : null;

  const rawSource = typeof obj.sourceLabel === 'string' ? obj.sourceLabel.trim() : '';
  const sourceLabel = (rawSource || (fallbackLang === 'bn' ? 'সাধারণ স্বাস্থ্য তথ্য (Gemini)' : 'General health guidance (Gemini)'))
    .replace(/[<>]/g, '')
    .slice(0, 120);

  return {
    ok: true,
    reply: {
      answer,
      needsHuman,
      urgency,
      suggestedRoute,
      suggestedSearchCategory,
      sourceLabel,
    },
  };
}

export function classifyGeminiError(err: unknown): {
  status: number;
  code: JiggashaErrorCode;
  retryable: boolean;
} {
  const obj = (err && typeof err === 'object' ? err : {}) as Record<string, unknown>;
  const statusNum =
    typeof obj.status === 'number'
      ? obj.status
      : typeof obj.statusCode === 'number'
      ? obj.statusCode
      : 0;
  const msg = String(obj.message || '').toLowerCase();
  const name = String(obj.name || '').toLowerCase();

  if (name === 'aborterror' || msg.includes('timeout') || msg.includes('timed out') || msg.includes('aborted')) {
    return { status: 504, code: 'TIMEOUT', retryable: false };
  }
  if (statusNum === 401 || statusNum === 403 || msg.includes('api key') || msg.includes('unauthenticated') || msg.includes('permission denied')) {
    return { status: 502, code: 'AUTH_ERROR', retryable: false };
  }
  if (statusNum === 404 || (msg.includes('model') && msg.includes('not found'))) {
    return { status: 502, code: 'MODEL_NOT_FOUND', retryable: false };
  }
  if (statusNum === 429 || msg.includes('quota') || msg.includes('resource_exhausted') || msg.includes('rate limit')) {
    return { status: 429, code: 'QUOTA_EXCEEDED', retryable: false };
  }
  if (msg.includes('safety') || msg.includes('blocked') || msg.includes('refusal') || msg.includes('policy')) {
    return { status: 422, code: 'SAFETY_REFUSAL', retryable: false };
  }
  if (statusNum >= 500 || msg.includes('unavailable') || msg.includes('overloaded')) {
    return { status: 503, code: 'UPSTREAM_ERROR', retryable: true };
  }
  if (msg.includes('fetch failed') || msg.includes('enotfound') || msg.includes('econnreset') || msg.includes('network')) {
    return { status: 502, code: 'NETWORK_ERROR', retryable: true };
  }
  return { status: 502, code: 'UPSTREAM_ERROR', retryable: false };
}

function buildInputTranscript(payload: JiggashaRequestPayload): string {
  const langLabel = payload.language === 'bn' ? 'Bangla (bn)' : 'English (en)';
  const turns = payload.messages
    .map((m) => `${m.role === 'user' ? 'Citizen' : 'Assistant'}: ${m.text}`)
    .join('\n');
  return `Preferred reply language: ${langLabel}\n\nConversation:\n${turns}`;
}

export async function generateJiggashaReply(
  payload: JiggashaRequestPayload
): Promise<
  | { ok: true; reply: JiggashaStructuredReply; model: string }
  | { ok: false; status: number; code: JiggashaErrorCode }
> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return { ok: false, status: 503, code: 'MISSING_KEY' };
  }

  const configuredModel = process.env.GEMINI_CHAT_MODEL?.trim() || DEFAULT_CHAT_MODEL;
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const input = buildInputTranscript(payload);

  const attemptCall = async (targetModel: string, timeoutMs: number): Promise<string | undefined> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);
    try {
      const interaction = await Promise.race([
        ai.interactions.create(
          {
            model: targetModel,
            input,
            system_instruction: SYSTEM_INSTRUCTION,
            store: false,
            generation_config: {
              thinking_level: 'minimal',
              max_output_tokens: 500,
            },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: RESPONSE_SCHEMA,
            },
          },
          { signal: controller.signal }
        ),
        new Promise<never>((_, reject) => {
          controller.signal.addEventListener('abort', () => reject(new Error('Request timeout')));
        }),
      ]);
      return interaction.output_text;
    } finally {
      clearTimeout(timer);
    }
  };

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const modelForAttempt =
      attempt === 1 && configuredModel !== DEFAULT_CHAT_MODEL ? DEFAULT_CHAT_MODEL : configuredModel;
    try {
      const rawText = await attemptCall(modelForAttempt, REQUEST_TIMEOUT_MS);
      const parsed = parseJiggashaStructuredReply(rawText, payload.language);
      if (!parsed.ok) {
        return { ok: false, status: 502, code: parsed.code };
      }
      return { ok: true, reply: parsed.reply, model: modelForAttempt };
    } catch (err) {
      lastErr = err;
      const classified = classifyGeminiError(err);
      const canFallbackModel =
        attempt === 0 &&
        configuredModel !== DEFAULT_CHAT_MODEL &&
        (classified.code === 'TIMEOUT' || classified.code === 'MODEL_NOT_FOUND' || classified.retryable);
      if ((!classified.retryable && !canFallbackModel) || attempt === 1) {
        return { ok: false, status: classified.status, code: classified.code };
      }
      await new Promise((r) => setTimeout(r, 400));
    }
  }

  const finalErr = classifyGeminiError(lastErr);
  return { ok: false, status: finalErr.status, code: finalErr.code };
}

export function getChatConfigStatus(): { chatConfigured: boolean; model: string } {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return {
    chatConfigured: Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY'),
    model: process.env.GEMINI_CHAT_MODEL?.trim() || DEFAULT_CHAT_MODEL,
  };
}
