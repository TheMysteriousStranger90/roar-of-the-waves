# Roar of the Waves

Official website for the one-man musical project **Roar of the Waves** — dark piano and cinematic soundscapes.

## Stack

- Angular 22 (standalone components, no NgModules), built with `@angular/build`
- Signals for state, `ChangeDetectionStrategy.OnPush`, zoneless change detection (no zone.js)
- TypeScript strict + `strictTemplates`, `noUncheckedIndexedAccess`
- Lazy-loaded routes
- Static prerendering (`@angular/ssr`, `outputMode: "static"`) with client hydration
- Feature-sliced structure: `core` / `shared` / `features`
- Lightweight signal-based i18n — English / Russian, no third-party i18n library; the language is part of the URL (`/…` and `/ru/…`)
- SEO service (Title, Meta, Open Graph, canonical, `hreflang`, JSON-LD), `robots.txt`, `sitemap.xml`
- Security headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`) in `vercel.json`
- Accessibility: skip-link, `prefers-reduced-motion`
- Plain SCSS with design tokens, no third-party UI libraries

## Getting started

Requires Node.js 22 (22.22.3+), 24 (24.15+) or 26, as Angular 22 does. Install dependencies and start the dev server:

```bash
npm install
npm start
```

The app will be available at `http://localhost:4200`.

## Build

```bash
npm run build
```

Build output goes to `dist/roar-of-the-waves/browser`. `npm run build` runs `ng build` (which prerenders
every route into its own `index.html`) and then `scripts/postbuild.mjs`, which writes `404.html`.

## Prerendering, SEO and hosting

- All pages exist twice — English at `/`, `/music`, `/ai-check`, `/coordinates`, `/about`, `/photos`, `/contact` and Russian under
  `/ru/…` — and are prerendered at build time, so crawlers and link-preview bots (Telegram, VK, Facebook, X)
  get the real HTML: title, description, Open Graph / Twitter tags, canonical and `hreflang` links.
- `src/index.html` carries static Open Graph defaults; `SeoService` overwrites them per page and language.
  The preview image is `public/og-image.jpg` (1200×630).
- Unknown URLs get the real `404.html` with HTTP status 404 and `noindex` (no catch-all rewrite in `vercel.json`).
- Adding a page: add it to `pages()` in `src/app/app.routes.ts`, call `SeoService.apply` with a language-neutral
  `path`, add the URL (both languages) to `public/sitemap.xml`. Use `LanguageService.link('/path')` for internal links.
- Adding a photo: put `<slug>.jpg` (the original, for the lightbox) and `<slug>-thumb.webp` (~800 px wide, for the
  grid) into `src/assets/images/photos/` and add an entry (year, alt text in EN and RU, thumbnail size) to `PHOTOS` in
  `src/app/features/photos/photos.data.ts`. A new year gets its own tab on the Photos page automatically.
- `vercel.json` sets the Content-Security-Policy. `style-src` needs `'unsafe-inline'` because Angular injects
  component styles as `<style>` elements; `script-src` is `'self'` only, which is why `inlineCritical` is switched off in
  `angular.json` (it would add an inline `onload` handler) and the theme bootstrap lives in `public/theme-init.js`.
  If you embed another third-party service, add its origin to the matching directive.

## Contact form

The Contact page (`/contact`, `/ru/contact`) posts to `api/contact.ts`, a Vercel Function (Node.js runtime) that
validates the message and sends it to the project mailbox through the [Resend](https://resend.com) REST API.
The visitor's address is set as `Reply-To`. Spam protection: hidden honeypot field, same-origin check, length
limits and a best-effort per-IP throttle (5 messages / 10 min per function instance).

Setup (once):

1. Create a Resend account **with the address that should receive the messages** and make an API key.
2. In Vercel → Project → Settings → Environment Variables add `RESEND_API_KEY` (and optionally
   `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` — see `.env.example`) for Production and Preview, then redeploy.
3. Optional: verify your own domain in Resend and set `CONTACT_FROM_EMAIL` to an address on it, so messages can
   be delivered to any mailbox and do not come from the shared `onboarding@resend.dev` sender.

`ng serve` does not run `api/`; test the form locally with `vercel dev` (needs `.env.local`). If the request
fails, the form shows an error with a plain `mailto:` link as a fallback.

## Project structure

```
src/
├── app/
│   ├── core/        # services, models, tokens, i18n dictionary
│   ├── shared/      # reusable components, pipes, directives
│   └── features/    # pages (home, music, ai-check, coordinates, about, photos, contact, not-found)
├── assets/data/     # track catalogue
├── main.ts          # browser entry
├── main.server.ts   # prerender entry
└── styles/          # design tokens, reset, global styles
api/                 # Vercel Functions (contact form), type-checked with tsconfig.api.json
public/              # robots.txt, sitemap.xml, site.webmanifest, og-image.jpg, favicons, fonts
scripts/             # postbuild.mjs (page-specific preloads, 404.html)
tests/api/           # unit tests of the contact API
e2e/                 # Playwright tests and the Vercel-like static server they use
```

## Internationalization

The UI ships with English (default) and Russian copy. The URL decides the language: `/…` is English, `/ru/…`
is Russian (route guards in `src/app/app.routes.ts` set the signal held by `LanguageService`,
`src/app/core/services/language.service.ts`). All strings live in `src/app/core/i18n/translations.ts`.
The header switch opens the same page in the other language and remembers the choice in `localStorage`; a
visitor who chose Russian is sent from the bare root `/` to `/ru` on their next visit. Other URLs are never
redirected, and English is what a first-time visitor sees.

## Theming

Dark is the default theme. Visitors can switch to light mode from the
header; the choice is persisted to `localStorage`.

## Code quality and tests

| Command                | What it does                                                                     |
| ---------------------- | -------------------------------------------------------------------------------- |
| `npm run format`       | Formats the code with Prettier (`format:check` only checks)                      |
| `npm run lint`         | ESLint with `angular-eslint`, including the inline templates and their a11y rules |
| `npm run typecheck`    | Type-checks `api/`, the tests and the test configs (the app is checked by `ng build`) |
| `npm test`             | Unit tests (Vitest): i18n paths, data models and JSON files, the contact API     |
| `npm run e2e`          | End-to-end tests (Playwright) against the production build — run `npm run build` first |

Unit tests sit next to the code (`src/**/*.spec.ts`); the contact API tests live in `tests/api/`,
because every file inside `api/` would be deployed as a Vercel Function.

The e2e tests (`e2e/`) serve `dist/` with `e2e/static-server.mjs`, which mimics Vercel: clean URLs,
`404.html` with status 404, and the headers of `vercel.json`, including the CSP. Every test fails on a
console error, an uncaught exception or a CSP violation. They cover the SEO tags of every page listed in
`public/sitemap.xml`, hydration, the language and theme switches, the 404 page, the contact form (the API
is stubbed) and an axe accessibility check. First run: `npx playwright install chromium`.

## Continuous integration

Every push and pull request against `master` or `develop` runs
[`.github/workflows/ci.yml`](./.github/workflows/ci.yml) on Node.js 22: formatting, lint, type checks,
unit tests, the production build and the e2e tests (the Playwright report is uploaded when they fail).
Dependabot ([`.github/dependabot.yml`](./.github/dependabot.yml)) proposes weekly dependency updates
against `develop`; Angular major versions are left to `ng update`.

## Author

Bohdan Harabadzhyu (Bogdan Garabagiu)

## License

MIT — see [LICENSE](./LICENSE).
