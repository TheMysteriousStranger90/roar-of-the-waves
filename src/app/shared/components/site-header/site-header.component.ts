import { DOCUMENT, PlatformLocation } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

import { localizePath } from '@core/i18n/localized-path';
import { LanguageService } from '@core/services/language.service';

type Theme = 'light' | 'dark';

/** Shared with public/theme-init.js, which applies the saved theme before first paint. */
const THEME_STORAGE_KEY = 'rotw-theme';
/** Browser UI colour per theme: mirrors --c-paper in src/styles/_tokens.scss and public/theme-init.js. */
const THEME_COLOR: Record<Theme, string> = { dark: '#0a0a0a', light: '#f4f3f1' };

@Component({
  selector: 'rotw-site-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="header">
      <div class="shell header__inner">
        <a class="header__brand display" [routerLink]="lang.link('/')">Roar of the Waves</a>

        <nav class="header__nav" [attr.aria-label]="t().header.navLabel">
          <a [routerLink]="lang.link('/')" routerLinkActive="is-active" [routerLinkActiveOptions]="{ exact: true }">{{ t().nav.home }}</a>
          <a [routerLink]="lang.link('/music')" routerLinkActive="is-active">{{ t().nav.music }}</a>
          <a [routerLink]="lang.link('/about')" routerLinkActive="is-active">{{ t().nav.about }}</a>
          <a [routerLink]="lang.link('/contact')" routerLinkActive="is-active">{{ t().nav.contact }}</a>
        </nav>

        <div class="header__controls">
          <!-- A real link, so crawlers and "open in new tab" reach the other language version too. -->
          <a
            class="header__pill"
            [routerLink]="otherLangPath()"
            [attr.hreflang]="lang.otherLang()"
            [attr.aria-label]="t().header.langToggleAriaLabel"
            (click)="lang.rememberChoice(lang.otherLang())"
          >
            {{ lang.otherLang() === 'ru' ? 'RU' : 'EN' }}
          </a>

          <button
            type="button"
            class="header__pill"
            [attr.aria-label]="theme() === 'dark' ? t().header.themeLightAriaLabel : t().header.themeDarkAriaLabel"
            (click)="toggleTheme()"
          >
            {{ theme() === 'dark' ? t().header.themeLight : t().header.themeDark }}
          </button>
        </div>
      </div>
    </header>
  `,
  styles: `
    .header {
      position: sticky;
      top: 0;
      z-index: 20;
      backdrop-filter: blur(10px);
      background: color-mix(in srgb, var(--c-paper) 82%, transparent);
      border-bottom: 1px solid var(--c-line);
    }

    .header__inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-m);
      padding-block: 1rem;
    }

    .header__brand {
      font-size: var(--step-1);
      letter-spacing: 0.01em;
    }

    .header__nav {
      display: flex;
      flex-wrap: wrap;
      row-gap: 0.5rem;
      gap: var(--space-m);
      font-size: var(--step--1);
      letter-spacing: 0.22em;
      text-transform: uppercase;
    }

    .header__nav a {
      white-space: nowrap;
      color: var(--c-mute);
      transition: color 300ms var(--ease);
    }
    .header__nav a:hover, .header__nav a.is-active { color: var(--c-ink); }

    .header__controls {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .header__pill {
      display: inline-block;
      line-height: inherit;
      font-size: var(--step--1);
      letter-spacing: 0.22em;
      text-transform: uppercase;
      border: 1px solid var(--c-line);
      padding: 0.4rem 0.9rem;
      white-space: nowrap;
      transition: border-color 300ms var(--ease), color 300ms var(--ease);
    }

    .header__pill:hover {
      border-color: var(--c-ink);
      color: var(--c-ink);
    }

    @media (max-width: 46rem) {
      .header__inner { flex-wrap: wrap; row-gap: 0.75rem; }
      .header__brand { flex: 1 1 100%; }
      .header__nav { flex: 1 1 100%; gap: 1rem; }
    }

    @media (max-width: 26rem) {
      .header__nav { gap: 0.75rem; }
    }
  `,
})
export class SiteHeaderComponent {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);

  protected readonly lang = inject(LanguageService);
  protected readonly t = this.lang.dict;

  protected readonly theme = signal<Theme>(this.readInitialTheme());

  /**
   * Path of the current page, without query or fragment. Starts from the browser/request path
   * (the router's URL is still `/` until the initial navigation ends), so the prerendered link and
   * the first client render already point to the right page.
   */
  private readonly currentPath = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(inject(PlatformLocation).pathname),
      map((url) => url.split(/[?#]/)[0] || '/'),
    ),
    { requireSync: true },
  );

  /** The current page in the other language. */
  protected readonly otherLangPath = computed(() =>
    localizePath(this.currentPath(), this.lang.otherLang()),
  );

  constructor() {
    effect(() => {
      const value = this.theme();
      this.document.documentElement.setAttribute('data-theme', value);
      this.document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', THEME_COLOR[value]);
    });
  }

  /** Only an explicit choice is stored; until then every visit starts with the default theme. */
  protected toggleTheme(): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(next);
    try {
      this.document.defaultView?.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* storage unavailable — non-critical */
    }
  }

  private readInitialTheme(): Theme {
    const view = this.document.defaultView;
    try {
      const stored = view?.localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === 'dark' || stored === 'light') return stored;
    } catch {
      /* ignore */
    }
    // Dark is the default theme on first visit.
    return 'dark';
  }
}
