/**
 * POST /api/contact — Vercel Function (Node.js runtime) behind the Contact form.
 *
 * Validates the message and forwards it to the project mailbox through the Resend REST API.
 * The visitor's address goes into `Reply-To`, so answering the email replies to the visitor.
 *
 * Besides the GET/POST handlers, the pure helpers are exported for the unit tests in tests/api/;
 * the Vercel runtime only uses the HTTP method exports.
 *
 * Environment variables (Vercel → Project → Settings → Environment Variables):
 *   RESEND_API_KEY      required. API key from https://resend.com/api-keys
 *   CONTACT_TO_EMAIL    optional. Where messages are delivered. Default: roar_of_the_waves@outlook.com
 *   CONTACT_FROM_EMAIL  optional. Sender, e.g. "Roar of the Waves <contact@your-domain.com>" once the
 *                       domain is verified in Resend. Default: Resend's shared test sender.
 */

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const DEFAULT_TO = 'roar_of_the_waves@outlook.com';
const DEFAULT_FROM = 'Roar of the Waves <onboarding@resend.dev>';

export const MAX_BODY_BYTES = 10_000;
/** Same rules as the form: src/app/features/contact/contact-rules.ts (a unit test keeps them in sync). */
export const LIMITS = { name: 80, email: 120, subject: 120, message: 1500 } as const;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Best-effort throttle: state is per function instance, so it slows bursts but is not a hard quota. */
export const RATE_WINDOW_MS = 10 * 60 * 1000;
export const RATE_MAX = 5;
const hits = new Map<string, number[]>();

type ErrorCode = 'invalid' | 'rate_limited' | 'forbidden' | 'server';

export interface ContactPayload {
  readonly name: string;
  readonly email: string;
  readonly subject: string;
  readonly message: string;
  readonly website: string;
}

function json(
  status: number,
  body: { ok: true } | { ok: false; error: ErrorCode },
  headers?: HeadersInit,
): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  });
}

export function clientIp(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

export function isRateLimited(ip: string, now = Date.now()): boolean {
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);

  if (hits.size > 1000) {
    for (const [key, times] of hits) {
      if (times.every((time) => now - time >= RATE_WINDOW_MS)) hits.delete(key);
    }
  }
  return false;
}

/** The browser sends `Origin` on cross-site POSTs; only accept the site's own host. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true; // non-browser clients (curl); still validated and throttled below
  try {
    return new URL(origin).host === request.headers.get('host');
  } catch {
    return false;
  }
}

export function singleLine(value: string): string {
  return value.replace(/[\r\n\u2028\u2029]+/g, ' ').trim();
}

export function parse(raw: unknown): ContactPayload | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const text = (key: string): string =>
    typeof record[key] === 'string' ? (record[key] as string) : '';

  const payload: ContactPayload = {
    name: singleLine(text('name')),
    email: singleLine(text('email')),
    subject: singleLine(text('subject')),
    message: text('message').replace(/\r\n/g, '\n').trim(),
    website: text('website'),
  };

  const valid =
    payload.name.length > 0 &&
    payload.name.length <= LIMITS.name &&
    payload.email.length <= LIMITS.email &&
    EMAIL_PATTERN.test(payload.email) &&
    payload.subject.length > 0 &&
    payload.subject.length <= LIMITS.subject &&
    payload.message.length > 0 &&
    payload.message.length <= LIMITS.message;

  return valid ? payload : null;
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return json(403, { ok: false, error: 'forbidden' });

  if (isRateLimited(clientIp(request))) {
    return json(
      429,
      { ok: false, error: 'rate_limited' },
      { 'Retry-After': String(RATE_WINDOW_MS / 1000) },
    );
  }

  const contentType = request.headers.get('content-type') ?? '';
  if (!/^application\/json\b/i.test(contentType)) {
    return json(415, { ok: false, error: 'invalid' });
  }

  // Reject an oversized body from its declared length, before reading it. The real length is
  // still checked below, because the header can be missing (chunked) or lie.
  const declaredLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return json(413, { ok: false, error: 'invalid' });
  }

  let raw: unknown;
  try {
    const body = await request.text();
    if (new TextEncoder().encode(body).length > MAX_BODY_BYTES)
      return json(413, { ok: false, error: 'invalid' });
    raw = JSON.parse(body);
  } catch {
    return json(400, { ok: false, error: 'invalid' });
  }

  const payload = parse(raw);
  if (!payload) return json(400, { ok: false, error: 'invalid' });

  // Honeypot: real visitors never see or fill this field. Pretend success so bots learn nothing.
  if (payload.website !== '') return json(200, { ok: true });

  const apiKey = process.env['RESEND_API_KEY'];
  if (!apiKey) {
    console.error('contact: RESEND_API_KEY is not configured');
    return json(500, { ok: false, error: 'server' });
  }

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env['CONTACT_FROM_EMAIL'] || DEFAULT_FROM,
        to: [process.env['CONTACT_TO_EMAIL'] || DEFAULT_TO],
        reply_to: [payload.email],
        subject: `[Contact] ${payload.subject}`,
        text: `From: ${payload.name} <${payload.email}>\n\n${payload.message}\n`,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      console.error('contact: Resend rejected the request', response.status, await response.text());
      return json(502, { ok: false, error: 'server' });
    }
    return json(200, { ok: true });
  } catch (error) {
    console.error('contact: could not reach Resend', error);
    return json(502, { ok: false, error: 'server' });
  }
}

export function GET(): Response {
  return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
}
