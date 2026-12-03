import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

process.env.SKIP_SERVER_LISTEN = 'true';

const serverMod = await import('../public/books/server.ts');
const {
  app,
  optimizeConversationHistory,
  resolveModelName,
  extractJson,
  mapGeminiError,
  getCachedResponse,
  setCachedResponse,
  clearResponseCache,
  sanitizeText,
  checkRateLimit,
  resetRateLimiter,
} = serverMod;

const { parseMathTokens, groupTextBlocks } = await import('../src/components/MathRenderer.tsx');

let server: Server;
let baseUrl = '';

before(async () => {
  clearResponseCache();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  server.closeAllConnections?.();
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

test('optimizeConversationHistory enforces sliding window, user lead, compression, and role merging', () => {
  assert.deepEqual(optimizeConversationHistory([], 8), []);

  const longOlderAnswer = 'A'.repeat(700);
  const messages = [
    { role: 'model' as const, text: 'Leading model message should be dropped' },
    { role: 'user' as const, text: 'Oldest user question' },
    { role: 'model' as const, text: longOlderAnswer },
    { role: 'user' as const, text: 'Clarification 1' },
    { role: 'user' as const, text: 'Clarification 2' },
    { role: 'model' as const, text: 'Latest response stays full length' },
    { role: 'user' as const, text: 'Follow up question' },
  ];

  const optimized = optimizeConversationHistory(messages, 8);
  assert.equal(optimized.length, 5);
  assert.equal(optimized[0].role, 'user');
  assert.equal(optimized[0].parts[0].text, 'Oldest user question');
  assert.equal(optimized[1].role, 'model');
  assert.ok(optimized[1].parts[0].text.endsWith('[tóm tắt ngữ cảnh]'));
  assert.ok(optimized[1].parts[0].text.length < 520);
  assert.equal(optimized[2].role, 'user');
  assert.equal(optimized[2].parts[0].text, 'Clarification 1\n\nClarification 2');
  assert.equal(optimized[3].role, 'model');
  assert.equal(optimized[3].parts[0].text, 'Latest response stays full length');
  assert.equal(optimized[4].role, 'user');
  assert.equal(optimized[4].parts[0].text, 'Follow up question');
});

test('resolveModelName and mapGeminiError handle model routing and error statuses', () => {
  assert.equal(resolveModelName('fast'), 'gemini-3.1-flash-lite');
  assert.equal(resolveModelName('general'), 'gemini-4-hydrogen');
  assert.equal(resolveModelName('complex'), 'gemini-4-hydrogen');

  assert.equal(mapGeminiError(new Error('403 PERMISSION_DENIED')).status, 403);
  assert.equal(mapGeminiError(new Error('429 RESOURCE_EXHAUSTED')).status, 429);
  assert.equal(mapGeminiError(new Error('404 NOT_FOUND')).status, 502);
  const internalErr = mapGeminiError(new Error('Internal secret stack https://internal.example/key'));
  assert.equal(internalErr.status, 500);
  assert.ok(!internalErr.message.includes('internal.example'));
});

test('sanitizeText strips control characters and caps length; checkRateLimit enforces burst limit', () => {
  assert.equal(sanitizeText('  abc\u0000\u0007def  ', 10), 'abcdef');
  assert.equal(sanitizeText('x'.repeat(200), 25).length, 25);

  resetRateLimiter();
  assert.equal(checkRateLimit('test-ip', 2).allowed, true);
  assert.equal(checkRateLimit('test-ip', 2).allowed, true);
  const blocked = checkRateLimit('test-ip', 2);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
  resetRateLimiter();
});

test('response cache respects insertion, hit, and invalidation', () => {
  clearResponseCache();
  assert.equal(getCachedResponse('missing'), null);
  setCachedResponse('hint:demo', { hint: 'Check derivative rule' }, 5000);
  assert.deepEqual(getCachedResponse('hint:demo'), { hint: 'Check derivative rule' });
  clearResponseCache();
  assert.equal(getCachedResponse('hint:demo'), null);
});

test('extractJson strips markdown fences and parses valid JSON', () => {
  const raw = '```json\n{"finalAnswer": "$$x^2$$", "steps": ["Bước 1"]}\n```';
  const parsed = extractJson<{ finalAnswer: string; steps: string[] }>(raw);
  assert.equal(parsed.finalAnswer, '$$x^2$$');
  assert.deepEqual(parsed.steps, ['Bước 1']);
});

test('parseMathTokens and groupTextBlocks keep inline math inside lists without scatter', () => {
  const sample = [
    '### Các bước chính',
    '1. **Chọn $u = x$:** Khi đạo hàm ta được $du = dx$.',
    '2. **Chọn $dv = \\sin(x)dx$:** Nguyên hàm cho $v = -\\cos(x)$.',
    '',
    '💡 **Mẹo:** Ghi nhớ thứ tự Log - Đa - Lượng - Mũ',
  ].join('\n');

  const tokens = parseMathTokens(sample);
  assert.equal(tokens.filter((t) => t.type === 'inline-math').length, 4);

  const blocks = groupTextBlocks(sample);
  assert.equal(blocks[0].type, 'header');
  assert.equal(blocks[1].type, 'list');
  if (blocks[1].type === 'list') {
    assert.equal(blocks[1].items.length, 2);
    assert.ok(blocks[1].items[0].text.includes('$u = x$'));
  }
  assert.equal(blocks[2].type, 'callout');
});

test('GET /api/health responds with status ok, cache metadata, and security headers', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(res.headers.get('x-powered-by'), null);
  const data = (await res.json()) as { status: string; hasApiKey: boolean; cacheEntries: number };
  assert.equal(data.status, 'ok');
  assert.equal(typeof data.hasApiKey, 'boolean');
  assert.equal(typeof data.cacheEntries, 'number');
});

test('Malformed JSON payload returns clean HTTP 400 JSON error without stack trace', async () => {
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"broken":',
  });
  assert.equal(res.status, 400);
  const data = (await res.json()) as { error?: string };
  assert.ok(data.error && !data.error.includes('SyntaxError'));
});

test('API endpoints validate empty/invalid inputs cleanly without hitting Gemini', async () => {
  const health = (await (await fetch(`${baseUrl}/api/health`)).json()) as { hasApiKey: boolean };
  const expectedStatus = health.hasApiKey ? 400 : 500;

  const chatRes = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [] }),
  });
  assert.equal(chatRes.status, expectedStatus);

  const streamRes = await fetch(`${baseUrl}/api/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'model', text: 'only model' }] }),
  });
  assert.equal(streamRes.status, expectedStatus);

  const solveRes = await fetch(`${baseUrl}/api/solve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ problemText: '   ' }),
  });
  assert.equal(solveRes.status, expectedStatus);

  const hintRes = await fetch(`${baseUrl}/api/quick-hint`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: '' }),
  });
  assert.equal(hintRes.status, expectedStatus);
});

test('Live Gemini API integration endpoints respond cleanly when GEMINI_API_KEY is configured', async (t) => {
  const health = (await (await fetch(`${baseUrl}/api/health`)).json()) as { hasApiKey: boolean };
  if (!health.hasApiKey) {
    t.skip('GEMINI_API_KEY is not configured in shell environment');
    return;
  }

  const hintRes = await fetch(`${baseUrl}/api/quick-hint`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'Đạo hàm của x^2 là gì?', subject: 'Toán' }),
  });
  assert.equal(hintRes.status, 200);
  const hintData = (await hintRes.json()) as { hint?: string; model?: string };
  assert.ok(hintData.hint && hintData.hint.length > 0);
  assert.equal(hintData.model, 'gemini-3.1-flash-lite');

  // Verify second identical call is served from cache
  const cachedRes = await fetch(`${baseUrl}/api/quick-hint`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'Đạo hàm của x^2 là gì?', subject: 'Toán' }),
  });
  const cachedData = (await cachedRes.json()) as { cached?: boolean };
  assert.equal(cachedData.cached, true);
});
