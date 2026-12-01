import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

/**
 * Keep in sync with public/theme-init.js, which applies the saved theme before first paint
 * (it cannot import this file: it runs before the app).
 */
export const THEME_STORAGE_KEY = 'rotw-theme';
/** Browser UI colour per theme: mirrors --c-paper in src/styles/_tokens.scss. */
export const THEME_COLOR: Readonly<Record<Theme, string>> = { dark: '#0a0a0a', light: '#f4f3f1' };
/** Theme of a first visit, and of the prerendered HTML. */
export const DEFAULT_THEME: Theme = 'dark';

/** Light/dark theme: `data-theme` on <html>, `<meta name="theme-color">` and the saved choice. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);

  private readonly current = signal<Theme>(this.readSavedTheme() ?? DEFAULT_THEME);
  readonly theme = this.current.asReadonly();

  constructor() {
    effect(() => {
      const value = this.current();
      this.document.documentElement.setAttribute('data-theme', value);
      this.document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', THEME_COLOR[value]);
    });
  }

  /** Only an explicit choice is stored; until then every visit starts with the default theme. */
  toggle(): void {
    const next: Theme = this.current() === 'dark' ? 'light' : 'dark';
    this.current.set(next);
    try {
      this.document.defaultView?.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* storage unavailable — non-critical */
    }
  }

  private readSavedTheme(): Theme | null {
    try {
      const saved = this.document.defaultView?.localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'dark' || saved === 'light' ? saved : null;
    } catch {
      return null; // no storage (prerendering, privacy mode)
    }
  }
}
