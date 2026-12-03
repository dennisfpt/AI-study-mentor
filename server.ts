import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, GenerateContentResponse, Type } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

dotenv.config({ path: ['.env.local', '.env'] });

const require = createRequire(import.meta.url);
const app = express();
const isDev = process.env.NODE_ENV !== 'production';
const portArgIdx = process.argv.indexOf('--port');
const cliPort = portArgIdx !== -1 ? Number(process.argv[portArgIdx + 1]) : NaN;
const envPort = Number(process.env.PORT);
const PORT =
  Number.isFinite(cliPort) && cliPort > 0
    ? cliPort
    : isDev
      ? Number.isFinite(envPort) && envPort > 0 && envPort !== 8080
        ? envPort
        : 3000
      : Number.isFinite(envPort) && envPort > 0
        ? envPort
        : 3000;

const GEMINI_PRO_MODEL = 'gemini-2.5-pro';
const GEMINI_FALLBACK_MODEL = 'gemini-2.5-flash';

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(), microphone=(self)');
  next();
});

app.use(express.json({ limit: '10mb' }));
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON payload.' });
    return;
  }
  if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
    res.status(413).json({ error: 'Payload exceeds 10MB limit.' });
    return;
  }
  next(err);
});

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 60;
const MAX_RATE_ENTRIES = 2000;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(clientKey: string, limit: number = RATE_MAX_REQUESTS): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = rateBuckets.get(clientKey);

  if (!existing || now > existing.resetAt) {
    if (!existing && rateBuckets.size >= MAX_RATE_ENTRIES) {
      const oldest = rateBuckets.keys().next().value;
      if (oldest !== undefined) rateBuckets.delete(oldest);
    }
    rateBuckets.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }

  existing.count += 1;
  if (existing.count > limit) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimiter(): void {
  rateBuckets.clear();
}

app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  if (req.path === '/health') {
    next();
    return;
  }
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  const result = checkRateLimit(clientIp);
  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfterSec));
    res.status(429).json({ error: 'Too many requests, please wait a few seconds.' });
    return;
  }
  next();
});

const envApiKey = process.env.GEMINI_API_KEY || '';

function resolveGeminiApiKey(req?: Request): string {
  const headerKey =
    typeof req?.headers['x-gemini-api-key'] === 'string' ? req.headers['x-gemini-api-key'].trim() : '';
  return (headerKey || envApiKey).replace(/^["']|["']\$/g, '').trim();
}

function getAiClient(req?: Request): GoogleGenAI {
  const key = resolveGeminiApiKey(req);
  if (!key) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}
const MAX_CACHE_ENTRIES = 100;
const DEFAULT_CACHE_TTL_MS = 15 * 60 * 1000;
const responseCache = new Map<string, CacheEntry<unknown>>();

export function getCachedResponse<T>(key: string): T | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  responseCache.delete(key);
  responseCache.set(key, entry);
  return entry.value as T;
}

export function setCachedResponse<T>(key: string, value: T, ttlMs: number = DEFAULT_CACHE_TTL_MS): void {
  if (responseCache.has(key)) {
    responseCache.delete(key);
  } else if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) responseCache.delete(oldestKey);
  }
  responseCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function clearResponseCache(): void {
  responseCache.clear();
}

function getLangDirective(lang: unknown): string {
  return lang === 'en'
    ? 'CRITICAL REQUIREMENT: Respond 100% in natural, clear academic English. Do NOT output any Vietnamese words.'
    : 'YÊU CẦU NGÔN NGỮ: Trả lời hoàn toàn bằng tiếng Việt tự nhiên, rõ ràng, dễ hiểu.';
}

const ROLE_SYSTEM_INSTRUCTIONS: Record<string, string> = {
  mentor: `You are "Learning GPS AI Mentor" - a 24/7 intelligent multi-subject tutor.
Guide learners to understand core concepts, step-by-step logic, intuitive explanations (ELI5), and memory tips. Use $$...$$ and $...$ for math/science formulas.`,
  socratic: `You are a "Socratic Mentor". Do not give the final answer immediately. Ask 1-2 guiding questions so the student discovers the solution.`,
  examiner: `You are an "Academic Examiner". Evaluate the answer, highlight common mistakes, and provide 1 similar practice question.`,
};

export function optimizeConversationHistory(
  messages: Array<{ role: 'user' | 'model'; text: string }>,
  maxTurns: number = 8
) {
  if (!Array.isArray(messages) || messages.length === 0) return [];
  let slice = messages
    .filter((m) => m && (m.role === 'user' || m.role === 'model') && typeof m.text === 'string' && m.text.trim().length > 0)
    .slice(-maxTurns);
  while (slice.length > 0 && slice[0].role !== 'user') slice.shift();
  if (slice.length === 0) return [];

  const merged: Array<{ role: 'user' | 'model'; parts: [{ text: string }] }> = [];
  const compressThresholdIdx = Math.max(0, slice.length - 2);

  for (let idx = 0; idx < slice.length; idx++) {
    const m = slice[idx];
    let text = m.text.trim();

    if (m.role === 'model' && idx < compressThresholdIdx && text.length > 500) {
      text = `${text.slice(0, 480).trimEnd()}... [summary]`;
    }

    const last = merged[merged.length - 1];
    if (last && last.role === m.role) {
      last.parts[0].text += `\n\n${text}`;
    } else {
      merged.push({ role: m.role, parts: [{ text }] });
    }
  }
  return merged;
}

export function sanitizeText(value: unknown, maxLen: number = 4000): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function resolveModelName(_mode?: unknown): string {
  return GEMINI_PRO_MODEL;
}

export function extractJson<T = Record<string, unknown>>(rawText?: string): T {
  const cleaned = (rawText || '{}')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}') as T;
}

export function mapGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (raw === 'MISSING_API_KEY') {
    return { status: 400, message: 'GEMINI_API_KEY is missing in .env or request header.' };
  }
  const lower = raw.toLowerCase();
  if (lower.includes('permission_denied') || lower.includes('api_key_invalid') || lower.includes('403') || lower.includes('400')) {
    return { status: 400, message: `Invalid or rejected Gemini API key (${raw.slice(0, 140)}).` };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return { status: 429, message: 'Rate limit reached. Please retry in a few seconds.' };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return { status: 502, message: 'Requested Gemini Pro model is currently unavailable.' };
  }
  return { status: 500, message: `AI service error: ${raw.slice(0, 160) || 'temporarily unavailable'}.` };
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts: number = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isTransient = msg.includes('429') || msg.includes('503') || msg.includes('unavailable') || msg.includes('timeout');
      if (!isTransient || attempt >= maxAttempts) throw err;
      await new Promise((r) => setTimeout(r, 350 * attempt));
    }
  }
  throw lastErr;
}

function getBooksDirectory(): string {
  return path.resolve(process.cwd(), 'public', 'books');
}

app.post('/api/test-key', async (req: Request, res: Response): Promise<void> => {
  const candidates = [GEMINI_PRO_MODEL, GEMINI_FALLBACK_MODEL];
  let lastErr: unknown;
  try {
    const client = getAiClient(req);
    for (const model of candidates) {
      try {
        const response = await withRetry(() =>
          client.models.generateContent({
            model,
            contents: 'Reply with OK only.',
          })
        );
        res.json({
          ok: true,
          reply: response.text?.trim() || 'OK',
          model,
        });
        return;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr;
  } catch (err: unknown) {
    console.error('[/api/test-key]', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ ok: false, error: mapped.message });
  }
});

app.post('/api/chat/stream', async (req: Request, res: Response): Promise<void> => {
  const { messages, role = 'mentor', subject = 'Programming', lang = 'vi' } = req.body || {};
  let ai: GoogleGenAI;
  try {
    ai = getAiClient(req);
  } catch (err: unknown) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  const contents = optimizeConversationHistory(messages, 8);
  if (contents.length === 0) {
    res.status(400).json({ error: 'Invalid messages.' });
    return;
  }

  let selectedModel = GEMINI_PRO_MODEL;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let isClientConnected = true;
  req.on('close', () => {
    isClientConnected = false;
  });

  const safeRole = typeof role === 'string' && ROLE_SYSTEM_INSTRUCTIONS[role] ? role : 'mentor';
  const safeSubject = sanitizeText(subject, 60) || 'General';
  const systemInstruction = `${ROLE_SYSTEM_INSTRUCTIONS[safeRole]}\nSubject: ${safeSubject}.\n${getLangDirective(lang)}`;

  try {
    let streamResult;
    try {
      streamResult = await ai.models.generateContentStream({
        model: selectedModel,
        contents,
        config: { systemInstruction },
      });
    } catch (primaryErr) {
      console.warn(`[/api/chat/stream] primary model (${selectedModel}) failed, fallback to ${GEMINI_FALLBACK_MODEL}:`, primaryErr);
      selectedModel = GEMINI_FALLBACK_MODEL;
      streamResult = await ai.models.generateContentStream({
        model: selectedModel,
        contents,
        config: { systemInstruction },
      });
    }

    let sentAnyChunk = false;
    for await (const chunk of streamResult) {
      if (!isClientConnected) break;
      if (chunk.text) {
        sentAnyChunk = true;
        res.write(`data: ${JSON.stringify({ text: chunk.text, model: selectedModel })}\n\n`);
      }
    }
    if (!sentAnyChunk && isClientConnected) {
      res.write(
        `data: ${JSON.stringify({
          error: lang === 'en' ? 'Empty response from Gemini.' : 'Gemini không trả về nội dung.',
          done: true,
        })}\n\n`
      );
      res.end();
      return;
    }
    if (isClientConnected) {
      res.write(`data: ${JSON.stringify({ done: true, model: selectedModel })}\n\n`);
      res.end();
    }
  } catch (error: unknown) {
    console.error('[/api/chat/stream]', error);
    const mapped = mapGeminiError(error);
    if (isClientConnected) {
      res.write(`data: ${JSON.stringify({ error: mapped.message, done: true })}\n\n`);
      res.end();
    }
  }
});

app.post('/api/chat', async (req: Request, res: Response): Promise<void> => {
  const { messages, role = 'mentor', subject = 'Programming', lang = 'vi' } = req.body || {};
  let ai: GoogleGenAI;
  try {
    ai = getAiClient(req);
  } catch (err: unknown) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  const contents = optimizeConversationHistory(messages, 8);
  if (contents.length === 0) {
    res.status(400).json({ error: 'Invalid messages.' });
    return;
  }

  let selectedModel = GEMINI_PRO_MODEL;
  const safeRole = typeof role === 'string' && ROLE_SYSTEM_INSTRUCTIONS[role] ? role : 'mentor';
  const safeSubject = sanitizeText(subject, 60) || 'General';
  const systemInstruction = `${ROLE_SYSTEM_INSTRUCTIONS[safeRole]}\nSubject: ${safeSubject}.\n${getLangDirective(lang)}`;

  try {
    let response: GenerateContentResponse;
    try {
      response = await withRetry(() =>
        ai.models.generateContent({
          model: selectedModel,
          contents,
          config: { systemInstruction },
        })
      );
    } catch {
      selectedModel = GEMINI_FALLBACK_MODEL;
      response = await withRetry(() =>
        ai.models.generateContent({
          model: selectedModel,
          contents,
          config: { systemInstruction },
        })
      );
    }
    res.json({ text: response.text || '', model: selectedModel });
  } catch (err: unknown) {
    console.error('[/api/chat]', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/solve', async (req: Request, res: Response): Promise<void> => {
  const {
    problemText = '',
    imageBase64 = '',
    imageMimeType = 'image/jpeg',
    subject = 'General',
    isDetailed = true,
    lang = 'vi',
  } = req.body || {};

  let ai: GoogleGenAI;
  try {
    ai = getAiClient(req);
  } catch (err: unknown) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  const cleanProblem = sanitizeText(problemText, 3000);
  const hasImage = typeof imageBase64 === 'string' && imageBase64.length > 50;
  if (!cleanProblem && !hasImage) {
    res.status(400).json({ error: lang === 'en' ? 'Please enter a question or upload an image.' : 'Vui lòng nhập đề bài hoặc tải ảnh.' });
    return;
  }
  const safeSubject = sanitizeText(subject, 60) || 'General';
  const cacheKey = hasImage ? '' : `solve:pro:${lang}:${safeSubject}:${isDetailed ? '1' : '0'}:${cleanProblem.toLowerCase()}`;
  if (cacheKey) {
    const cached = getCachedResponse<{ success: boolean; solution: unknown; model: string }>(cacheKey);
    if (cached) {
      res.json({ ...cached, cached: true });
      return;
    }
  }

  let model = GEMINI_PRO_MODEL;
  const promptText = `Subject: ${safeSubject}. ${
    hasImage
      ? `Read the problem in the attached image${cleanProblem ? ` with note: "${cleanProblem}"` : ''}, extract it into "problemStatement", and solve it step-by-step.`
      : `Solve and analyze: "${cleanProblem}".`
  }
Mode: ${isDetailed ? 'Detailed step-by-step' : 'Concise summary'}.
Use LaTeX ($$...$$ or $...$) for formulas.
${getLangDirective(lang)}`;

  const contentsPayload: unknown = hasImage
    ? [{ inlineData: { data: imageBase64, mimeType: imageMimeType || 'image/jpeg' } }, promptText]
    : promptText;

  const solveSchema = {
    type: Type.OBJECT,
    properties: {
      problemStatement: { type: Type.STRING },
      finalAnswer: { type: Type.STRING },
      steps: { type: Type.ARRAY, items: { type: Type.STRING } },
      eli5Explanation: { type: Type.STRING },
      quickTip: { type: Type.STRING },
      commonMistake: { type: Type.STRING },
    },
    required: ['problemStatement', 'finalAnswer', 'steps', 'eli5Explanation', 'quickTip', 'commonMistake'],
  };

  try {
    let response: GenerateContentResponse;
    try {
      response = await withRetry(() =>
        ai.models.generateContent({
          model,
          contents: contentsPayload as any,
          config: { responseMimeType: 'application/json', responseSchema: solveSchema },
        })
      );
    } catch {
      model = GEMINI_FALLBACK_MODEL;
      response = await withRetry(() =>
        ai.models.generateContent({
          model,
          contents: contentsPayload as any,
          config: { responseMimeType: 'application/json', responseSchema: solveSchema },
        })
      );
    }

    const parsed = extractJson(response.text);
    const payload = { success: true, solution: parsed, model };
    if (cacheKey) setCachedResponse(cacheKey, payload);
    res.json(payload);
  } catch (err: unknown) {
    console.error('[/api/solve]', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/quick-hint', async (req: Request, res: Response): Promise<void> => {
  const { question, subject = 'General', lang = 'vi' } = req.body || {};
  let ai: GoogleGenAI;
  try {
    ai = getAiClient(req);
  } catch (err: unknown) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  const cleanQuestion = sanitizeText(question, 1500);
  if (!cleanQuestion) {
    res.status(400).json({ error: 'Missing question.' });
    return;
  }
  const safeSubject = sanitizeText(subject, 60) || 'General';
  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: GEMINI_PRO_MODEL,
        contents: `Give 1 short hint (under 25 words) for this ${safeSubject} question: "${cleanQuestion}". Do not give the direct answer. ${getLangDirective(lang)}`,
      })
    );
    res.json({ hint: response.text?.trim() || '', model: GEMINI_PRO_MODEL });
  } catch (err: unknown) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/generate-adaptive-quiz', async (req: Request, res: Response): Promise<void> => {
  const { recentTopic = 'Core Concepts', subject = 'General', lang = 'vi' } = req.body || {};
  let ai: GoogleGenAI;
  try {
    ai = getAiClient(req);
  } catch (err: unknown) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  const cleanTopic = sanitizeText(recentTopic, 200) || 'Core Concepts';
  const safeSubject = sanitizeText(subject, 80) || 'General';

  const prompt = `STRICT SUBJECT LOCK: Every single question MUST belong 100% to the subject "${safeSubject}" and focus on the topic "${cleanTopic}". Do NOT generate questions from any other academic subject.
Create 3 progressive multiple-choice questions for subject "${safeSubject}" on topic "${cleanTopic}":
1) easy ("Level 1: Basic", "🟢 Easy", xpReward: 15)
2) medium ("Level 2: Applied", "🟡 Medium", xpReward: 30)
3) hard ("Level 3: Advanced", "🔴 Hard", xpReward: 50)
Each question has 4 options, "correct" is index 0..3, and concise "explanation".
${getLangDirective(lang)}`;

  const quizSchema = {
    type: Type.OBJECT,
    properties: {
      topic: { type: Type.STRING },
      questions: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            difficulty: { type: Type.STRING },
            difficultyLabel: { type: Type.STRING },
            levelBadge: { type: Type.STRING },
            prompt: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            correct: { type: Type.INTEGER },
            explanation: { type: Type.STRING },
            xpReward: { type: Type.INTEGER },
          },
          required: ['id', 'difficulty', 'difficultyLabel', 'levelBadge', 'prompt', 'options', 'correct', 'explanation', 'xpReward'],
        },
      },
    },
    required: ['topic', 'questions'],
  };

  try {
    let model = GEMINI_PRO_MODEL;
    let response: GenerateContentResponse;
    try {
      response = await withRetry(() =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json', responseSchema: quizSchema },
        })
      );
    } catch {
      model = GEMINI_FALLBACK_MODEL;
      response = await withRetry(() =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json', responseSchema: quizSchema },
        })
      );
    }

    const parsed = extractJson<{ topic?: string; questions?: any[] }>(response.text);
    if (Array.isArray(parsed.questions)) {
      parsed.questions = parsed.questions.map((q, idx) => ({
        ...q,
        id: q.id || `q${idx + 1}`,
        correct:
          Array.isArray(q.options) && q.options.length > 0
            ? Math.max(0, Math.min(q.options.length - 1, Number(q.correct) || 0))
            : 0,
      }));
    }
    res.json({ success: true, quiz: parsed, model });
  } catch (err: unknown) {
    console.error('[/api/generate-adaptive-quiz]', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/ai-analysis', async (req: Request, res: Response): Promise<void> => {
  const { recentTopics = [], quizAccuracy = 0, level = 'Beginner', lang = 'vi' } = req.body || {};
  let ai: GoogleGenAI;
  try {
    ai = getAiClient(req);
  } catch (err: unknown) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  const topicsSummary = Array.isArray(recentTopics) && recentTopics.length > 0 ? recentTopics.slice(0, 3).join(', ') : 'Core Topics';

  const analysisSchema = {
    type: Type.OBJECT,
    properties: {
      summary: { type: Type.STRING },
      strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
      focusAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
      nextStepTopic: { type: Type.STRING },
    },
    required: ['summary', 'strengths', 'focusAreas', 'nextStepTopic'],
  };

  const prompt = `AI Study Coach for level "${level}". Recent topics: ${topicsSummary}. Accuracy: ${quizAccuracy}%.
Provide summary, 2 strengths, 2 focusAreas, and 1 nextStepTopic. ${getLangDirective(lang)}`;

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: GEMINI_PRO_MODEL,
        contents: prompt,
        config: { responseMimeType: 'application/json', responseSchema: analysisSchema },
      })
    );
    res.json({ success: true, analysis: extractJson(response.text), model: GEMINI_PRO_MODEL });
  } catch (err: unknown) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/generate-roadmap', async (req: Request, res: Response): Promise<void> => {
  const { subject = 'Programming', level = 'Zero / Beginner', goal = 'Master core concepts', lang = 'vi' } = req.body || {};
  let ai: GoogleGenAI;
  try {
    ai = getAiClient(req);
  } catch (err: unknown) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  const safeSubject = sanitizeText(subject, 80) || 'Programming';
  const safeLevel = sanitizeText(level, 50) || 'Zero / Beginner';
  const safeGoal = sanitizeText(goal, 120) || 'Master core concepts';

  const roadmapSchema = {
    type: Type.OBJECT,
    properties: {
      steps: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            step: { type: Type.INTEGER },
            title: { type: Type.STRING },
            sub: { type: Type.STRING },
            status: { type: Type.STRING },
            lessonTopic: { type: Type.STRING },
            summary: { type: Type.STRING },
            formula: { type: Type.STRING },
            miniExercise: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correct: { type: Type.INTEGER },
                explanation: { type: Type.STRING },
              },
              required: ['question', 'options', 'correct', 'explanation'],
            },
          },
          required: ['step', 'title', 'sub', 'status', 'lessonTopic', 'summary', 'formula', 'miniExercise'],
        },
      },
    },
    required: ['steps'],
  };

  const prompt = `Design a 4-step Learning GPS roadmap for "${safeSubject}" starting from "${safeLevel}" with goal "${safeGoal}".
step 1 status = "current", step 2, 3, 4 status = "upcoming".
Explain clearly where a beginner should start and why.
${getLangDirective(lang)}`;

  try {
    let model = GEMINI_PRO_MODEL;
    let response: GenerateContentResponse;
    try {
      response = await withRetry(() =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json', responseSchema: roadmapSchema },
        })
      );
    } catch {
      model = GEMINI_FALLBACK_MODEL;
      response = await withRetry(() =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json', responseSchema: roadmapSchema },
        })
      );
    }

    const parsed = extractJson<{ steps?: unknown[] }>(response.text);
    res.json({ success: true, steps: Array.isArray(parsed.steps) ? parsed.steps : [], model });
  } catch (err: unknown) {
    console.error('[/api/generate-roadmap]', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.get('/api/books', (_req: Request, res: Response) => {
  const booksDir = getBooksDirectory();
  if (!fs.existsSync(booksDir)) {
    res.json({ books: [], booksDir, exists: false });
    return;
  }
  const files = fs.readdirSync(booksDir).filter((f) => f.toLowerCase().endsWith('.pdf'));
  const books = files.map((file) => {
    const stats = fs.statSync(path.join(booksDir, file));
    return {
      fileName: file,
      title: file
        .replace(/\.pdf$/i, '')
        .replace(/\s*\(\d+\)\s*$/, '')
        .replace(/NotesForProfessionals/i, ' - Notes for Professionals')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .trim(),
      url: `/books/${encodeURIComponent(file)}`,
      sizeMb: (stats.size / (1024 * 1024)).toFixed(1),
    };
  });
  res.json({ books, booksDir, exists: true });
});

app.post('/api/ask-book', async (req: Request, res: Response): Promise<void> => {
  const { fileName, question = '', lang = 'vi' } = req.body || {};
  let ai: GoogleGenAI;
  try {
    ai = getAiClient(req);
  } catch (err: unknown) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  const safeFile = path.basename(String(fileName || ''));
  const filePath = path.join(getBooksDirectory(), safeFile);
  if (!safeFile || !fs.existsSync(filePath)) {
    res.status(404).json({ error: lang === 'en' ? 'Book PDF file not found.' : 'Không tìm thấy file sách PDF trong thư mục public/books.' });
    return;
  }

  const cleanQuestion = sanitizeText(question, 1000);
  const cacheKey = `book:pro:${lang}:${safeFile}:${cleanQuestion.toLowerCase()}`;
  const cached = getCachedResponse<{ answer: string; book: string; model: string }>(cacheKey);
  if (cached) {
    res.json({ ...cached, cached: true });
    return;
  }

  try {
    const pdfParse = require('pdf-parse');
    const dataBuffer = fs.readFileSync(filePath);
    const pdfData = await pdfParse(dataBuffer, { max: 30 });
    const bookExcerpt = (pdfData.text || '').slice(0, 20000);

    const prompt = `${getLangDirective(lang)}
You are tutoring a student using the official PDF textbook "${safeFile}".
Format the response using clear headings and bullet points (do NOT use Markdown tables).
Below is the extracted text from the textbook:
"""
${bookExcerpt}
"""
Student request: "${cleanQuestion || 'Summarize the table of contents, core concepts, and key chapters of this book so a beginner knows how to study it.'}"`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: GEMINI_PRO_MODEL,
        contents: prompt,
      })
    );

    const payload = { answer: response.text || '', book: safeFile, model: GEMINI_PRO_MODEL };
    setCachedResponse(cacheKey, payload);
    res.json(payload);
  } catch (err: unknown) {
    console.error('[/api/ask-book]', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    provider: 'gemini-pro',
    model: GEMINI_PRO_MODEL,
    hasApiKey: Boolean(resolveGeminiApiKey(req)),
    cacheEntries: responseCache.size,
  });
});

app.use(express.static(path.resolve(process.cwd(), 'public')));

async function startServer() {
  let viteInstance: Awaited<ReturnType<typeof createViteServer>> | null = null;
  if (isDev) {
    const vitePromise = createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    }).then((vite) => {
      viteInstance = vite;
      return vite;
    });

    app.use(async (req, res, next) => {
      try {
        const vite = viteInstance ?? (await vitePromise);
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    app.use(express.static(path.resolve(process.cwd(), 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(process.cwd(), 'dist', 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Study Mentor Server (Gemini Pro) running on http://localhost:${PORT} (${isDev ? 'dev' : 'prod'})`);
  });

  const shutdown = async () => {
    server.close();
    if (viteInstance) await viteInstance.close().catch(() => {});
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
  return server;
}

export { app, startServer };

const currentFilePath = fileURLToPath(import.meta.url);
const entryFilePath = process.argv[1] ? path.resolve(process.argv[1]) : '';
const isMainModule = entryFilePath === currentFilePath;

if (isMainModule && process.env.SKIP_SERVER_LISTEN !== 'true') {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}