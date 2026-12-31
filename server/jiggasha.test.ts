import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyGeminiError,
  getChatConfigStatus,
  parseJiggashaStructuredReply,
  validateJiggashaRequest,
} from './jiggasha.ts';

test('getChatConfigStatus defaults to gemini-3.5-flash-lite when unset', () => {
  const prev = process.env.GEMINI_CHAT_MODEL;
  delete process.env.GEMINI_CHAT_MODEL;
  try {
    assert.equal(getChatConfigStatus().model, 'gemini-3.5-flash-lite');
  } finally {
    if (prev !== undefined) process.env.GEMINI_CHAT_MODEL = prev;
  }
});

test('validateJiggashaRequest accepts valid minimal chat turn without consent checkbox', () => {
  const res = validateJiggashaRequest({
    language: 'bn',
    messages: [{ role: 'user', text: 'জ্বর হলে কী করব?' }],
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.language, 'bn');
    assert.equal(res.data.messages.length, 1);
  }
});

test('validateJiggashaRequest rejects unexpected PII fields', () => {
  const piiField = validateJiggashaRequest({
    language: 'en',
    phone: '01700000000',
    messages: [{ role: 'user', text: 'Where is a hospital?' }],
  });
  assert.equal(piiField.ok, false);
});

test('validateJiggashaRequest rejects overly long messages and non-user trailing turn', () => {
  const tooLong = validateJiggashaRequest({
    language: 'en',
    consent: true,
    messages: [{ role: 'user', text: 'a'.repeat(801) }],
  });
  assert.equal(tooLong.ok, false);

  const trailingAssistant = validateJiggashaRequest({
    language: 'en',
    consent: true,
    messages: [
      { role: 'user', text: 'Hello' },
      { role: 'assistant', text: 'Hi' },
    ],
  });
  assert.equal(trailingAssistant.ok, false);
});

test('parseJiggashaStructuredReply enforces safe route allowlist and strips HTML', () => {
  const res = parseJiggashaStructuredReply(
    JSON.stringify({
      answer: 'Call 16263 <script>alert(1)</script> immediately.',
      needsHuman: false,
      urgency: 'urgent',
      suggestedRoute: 'evil_external',
      suggestedSearchCategory: 'ambulance',
      sourceLabel: 'Emergency safety notice',
    }),
    'en'
  );
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.reply.urgency, 'urgent');
    assert.equal(res.reply.needsHuman, true);
    assert.equal(res.reply.suggestedRoute, null);
    assert.equal(res.reply.suggestedSearchCategory, null);
    assert.equal(res.reply.answer.includes('<script>'), false);
  }
});

test('parseJiggashaStructuredReply fails cleanly on empty or malformed JSON', () => {
  assert.equal(parseJiggashaStructuredReply('', 'en').ok, false);
  assert.equal(parseJiggashaStructuredReply('not-json', 'bn').ok, false);
});

test('classifyGeminiError maps sanitized codes accurately', () => {
  assert.equal(classifyGeminiError({ status: 401, message: 'API key invalid' }).code, 'AUTH_ERROR');
  assert.equal(classifyGeminiError({ status: 403, message: 'Permission denied' }).code, 'AUTH_ERROR');
  assert.equal(classifyGeminiError({ status: 404, message: 'Model not found' }).code, 'MODEL_NOT_FOUND');
  assert.equal(classifyGeminiError({ status: 429, message: 'Quota exceeded' }).code, 'QUOTA_EXCEEDED');
  const timeoutErr = classifyGeminiError({ name: 'AbortError', message: 'aborted' });
  assert.equal(timeoutErr.code, 'TIMEOUT');
  assert.equal(timeoutErr.retryable, false);
  assert.equal(classifyGeminiError({ message: 'Response blocked by safety policy' }).code, 'SAFETY_REFUSAL');
  assert.equal(classifyGeminiError({ message: 'fetch failed ENOTFOUND' }).code, 'NETWORK_ERROR');
  assert.equal(classifyGeminiError({ status: 503, message: 'Service unavailable' }).code, 'UPSTREAM_ERROR');
});
