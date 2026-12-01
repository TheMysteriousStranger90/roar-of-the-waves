// Tests live outside api/: every file there would be deployed as a Vercel Function.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CONTACT_EMAIL_PATTERN,
  CONTACT_LIMITS,
} from '../../src/app/features/contact/contact-rules';
import {
  EMAIL_PATTERN,
  GET,
  LIMITS,
  MAX_BODY_BYTES,
  POST,
  RATE_MAX,
  RATE_WINDOW_MS,
  isRateLimited,
  isSameOrigin,
  parse,
  singleLine,
} from '../../api/contact';

const HOST = 'roar-of-the-waves.vercel.app';

const valid = {
  name: 'Ada',
  email: 'ada@example.com',
  subject: 'Hello',
  message: 'A message.',
  website: '',
};

let ipCounter = 0;
/** Each request gets its own client IP, so tests do not share the per-IP throttle. */
function request(
  body: unknown,
  { headers = {}, raw }: { headers?: Record<string, string>; raw?: string } = {},
): Request {
  return new Request(`https://${HOST}/api/contact`, {
    method: 'POST',
    headers: {
      host: HOST,
      origin: `https://${HOST}`,
      'content-type': 'application/json',
      'x-forwarded-for': `203.0.113.${++ipCounter}`,
      ...headers,
    },
    body: raw ?? JSON.stringify(body),
  });
}

async function errorOf(response: Response): Promise<string | undefined> {
  return ((await response.json()) as { error?: string }).error;
}

describe('validation rules', () => {
  it('match the rules of the contact form', () => {
    expect(LIMITS).toEqual(CONTACT_LIMITS);
    expect(EMAIL_PATTERN.source).toBe(CONTACT_EMAIL_PATTERN.source);
    expect(EMAIL_PATTERN.flags).toBe(CONTACT_EMAIL_PATTERN.flags);
  });
});

describe('singleLine', () => {
  it('collapses line breaks so a header cannot be injected', () => {
    expect(singleLine(' a\r\nBcc: x@y.z b ')).toBe('a Bcc: x@y.z b');
  });
});

describe('parse', () => {
  it('accepts a valid payload and normalises it', () => {
    expect(parse({ ...valid, name: ' Ada\n', message: 'line 1\r\nline 2 ' })).toEqual({
      ...valid,
      message: 'line 1\nline 2',
    });
  });

  it.each([
    ['not an object', 'text'],
    ['null', null],
    ['empty name', { ...valid, name: '  ' }],
    ['bad email', { ...valid, email: 'ada@example' }],
    ['empty subject', { ...valid, subject: '' }],
    ['empty message', { ...valid, message: '\n' }],
    ['name too long', { ...valid, name: 'a'.repeat(LIMITS.name + 1) }],
    ['message too long', { ...valid, message: 'a'.repeat(LIMITS.message + 1) }],
    ['non-string field', { ...valid, subject: 42 }],
  ])('rejects %s', (_case, payload) => {
    expect(parse(payload)).toBeNull();
  });
});

describe('isSameOrigin', () => {
  const withHeaders = (headers: Record<string, string>) =>
    new Request(`https://${HOST}/api/contact`, { headers: { host: HOST, ...headers } });

  it('accepts the site itself and clients without Origin', () => {
    expect(isSameOrigin(withHeaders({ origin: `https://${HOST}` }))).toBe(true);
    expect(isSameOrigin(withHeaders({}))).toBe(true);
  });

  it('rejects other sites and garbage', () => {
    expect(isSameOrigin(withHeaders({ origin: 'https://evil.example' }))).toBe(false);
    expect(isSameOrigin(withHeaders({ origin: `https://${HOST}.evil.example` }))).toBe(false);
    expect(isSameOrigin(withHeaders({ origin: 'null' }))).toBe(false);
  });
});

describe('isRateLimited', () => {
  it(`allows ${RATE_MAX} requests per window, then blocks until the window passes`, () => {
    const ip = '198.51.100.1';
    const start = 1_000_000;
    for (let i = 0; i < RATE_MAX; i++) expect(isRateLimited(ip, start + i)).toBe(false);
    expect(isRateLimited(ip, start + RATE_MAX)).toBe(true);
    expect(isRateLimited(ip, start + RATE_WINDOW_MS + RATE_MAX)).toBe(false);
  });
});

describe('POST /api/contact', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response('{"id":"1"}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('RESEND_API_KEY', 're_test');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('forwards a valid message to Resend with the visitor as Reply-To', async () => {
    const response = await POST(request(valid));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get('cache-control')).toBe('no-store');

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('https://api.resend.com/emails');
    const sent = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(sent).toMatchObject({ reply_to: [valid.email], subject: '[Contact] Hello' });
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer re_test');
  });

  it('pretends success for a filled honeypot and sends nothing', async () => {
    const response = await POST(request({ ...valid, website: 'https://spam.example' }));
    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects cross-site requests with 403', async () => {
    const response = await POST(request(valid, { headers: { origin: 'https://evil.example' } }));
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe('forbidden');
  });

  it('rejects a non-JSON body with 415', async () => {
    const response = await POST(
      request(valid, { headers: { 'content-type': 'application/x-www-form-urlencoded' } }),
    );
    expect(response.status).toBe(415);
  });

  it('rejects an oversized body with 413', async () => {
    const big = JSON.stringify({ ...valid, message: 'a'.repeat(MAX_BODY_BYTES) });
    expect((await POST(request(null, { raw: big }))).status).toBe(413);
  });

  it('rejects a declared oversized body with 413 before reading it', async () => {
    const declared = request(valid, { headers: { 'content-length': String(MAX_BODY_BYTES + 1) } });
    const read = vi.spyOn(declared, 'text');
    expect((await POST(declared)).status).toBe(413);
    expect(read).not.toHaveBeenCalled();
  });

  it('rejects invalid JSON and invalid fields with 400', async () => {
    expect((await POST(request(null, { raw: '{not json' }))).status).toBe(400);
    expect((await POST(request({ ...valid, email: 'nope' }))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('throttles a burst from one client with 429', async () => {
    const headers = { 'x-forwarded-for': '192.0.2.77' };
    for (let i = 0; i < RATE_MAX; i++) {
      expect((await POST(request(valid, { headers }))).status).toBe(200);
    }
    const blocked = await POST(request(valid, { headers }));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBe(String(RATE_WINDOW_MS / 1000));
  });

  it('answers 500 when the API key is missing', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    const response = await POST(request(valid));
    expect(response.status).toBe(500);
    expect(await errorOf(response)).toBe('server');
  });

  it('answers 502 when Resend fails or cannot be reached', async () => {
    fetchMock.mockResolvedValueOnce(new Response('bad', { status: 422 }));
    expect((await POST(request(valid))).status).toBe(502);

    fetchMock.mockRejectedValueOnce(new Error('network down'));
    expect((await POST(request(valid))).status).toBe(502);
  });
});

describe('GET /api/contact', () => {
  it('is not allowed', () => {
    const response = GET();
    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('POST');
  });
});
