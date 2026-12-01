/**
 * Validation rules of the contact form. The server (api/contact.ts) enforces the same rules on its
 * own — the Vercel Function stays a single self-contained file — and tests/api/contact.spec.ts
 * fails if the two ever drift apart.
 */
export const CONTACT_LIMITS = { name: 80, email: 120, subject: 120, message: 1500 } as const;

export const CONTACT_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
