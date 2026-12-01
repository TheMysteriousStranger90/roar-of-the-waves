import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { LanguageService } from '@core/services/language.service';
import { SeoService } from '@core/services/seo.service';
import { APP_CONFIG } from '@core/tokens/app-config.token';
import { RevealOnScrollDirective } from '@shared/directives/reveal-on-scroll.directive';

import { CONTACT_EMAIL_PATTERN, CONTACT_LIMITS } from './contact-rules';

type Field = 'name' | 'email' | 'subject' | 'message';
type FieldError = 'required' | 'invalidEmail' | null;
type SendState = 'idle' | 'sending' | 'success' | 'error' | 'rateLimited';

const COPIED_RESET_MS = 2000;
const ENDPOINT = '/api/contact';

@Component({
  selector: 'rotw-contact',
  standalone: true,
  imports: [RevealOnScrollDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="section">
      <div class="shell contact">
        <div class="contact__intro" rotwReveal>
          <p class="eyebrow">{{ t().contact.eyebrow }}</p>
          <h1 class="contact__title display">{{ t().contact.title }}</h1>
          <p class="contact__lede prose">{{ t().contact.lede }}</p>

          <h2 class="eyebrow contact__direct-heading">{{ t().contact.directHeading }}</h2>
          <div class="direct">
            <a class="direct__link" [href]="'mailto:' + config.contact.email">
              <span class="direct__label">{{ t().contact.emailLabel }}</span>
              <span class="direct__value">{{ config.contact.email }}</span>
            </a>
            <button
              type="button"
              class="direct__copy"
              [attr.aria-label]="t().contact.copyAriaLabel"
              (click)="copyEmail()"
            >
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <rect x="9" y="9" width="11" height="11" />
                <path d="M5 15V5a1 1 0 0 1 1-1h10" />
              </svg>
              <span>{{ copied() ? t().contact.copied : t().contact.copy }}</span>
            </button>
            <span class="visually-hidden" role="status">{{
              copied() ? t().contact.copied : ''
            }}</span>
          </div>
        </div>

        <form class="form" rotwReveal novalidate (submit)="submit($event)">
          <h2 class="visually-hidden">{{ t().contact.form.heading }}</h2>

          <!--
            Disabled in the prerendered HTML until the app has hydrated: before that, typed text
            would be wiped by the first render and "Send" would do a plain GET form submission.
          -->
          <fieldset class="form__fields" [disabled]="!hydrated()">
            <div class="form__row">
              <div class="field">
                <label class="field__label" for="contact-name">{{ t().contact.form.name }}</label>
                <input
                  id="contact-name"
                  class="field__control"
                  type="text"
                  autocomplete="name"
                  [attr.maxlength]="limits.name"
                  [value]="name()"
                  [attr.aria-invalid]="showError('name') ? 'true' : null"
                  [attr.aria-describedby]="showError('name') ? 'contact-name-error' : null"
                  (input)="name.set(read($event))"
                  (blur)="touch('name')"
                />
                @if (showError('name')) {
                  <p class="field__error" id="contact-name-error">{{ errorText(errors().name) }}</p>
                }
              </div>

              <div class="field">
                <label class="field__label" for="contact-email">{{ t().contact.form.email }}</label>
                <input
                  id="contact-email"
                  class="field__control"
                  type="email"
                  autocomplete="email"
                  inputmode="email"
                  [attr.maxlength]="limits.email"
                  [value]="email()"
                  [attr.aria-invalid]="showError('email') ? 'true' : null"
                  [attr.aria-describedby]="showError('email') ? 'contact-email-error' : null"
                  (input)="email.set(read($event))"
                  (blur)="touch('email')"
                />
                @if (showError('email')) {
                  <p class="field__error" id="contact-email-error">
                    {{ errorText(errors().email) }}
                  </p>
                }
              </div>
            </div>

            <div class="field">
              <label class="field__label" for="contact-subject">{{
                t().contact.form.subject
              }}</label>
              <input
                id="contact-subject"
                class="field__control"
                type="text"
                [attr.maxlength]="limits.subject"
                [value]="subject()"
                [attr.aria-invalid]="showError('subject') ? 'true' : null"
                [attr.aria-describedby]="showError('subject') ? 'contact-subject-error' : null"
                (input)="subject.set(read($event))"
                (blur)="touch('subject')"
              />
              @if (showError('subject')) {
                <p class="field__error" id="contact-subject-error">
                  {{ errorText(errors().subject) }}
                </p>
              }
            </div>

            <div class="field">
              <label class="field__label" for="contact-message">{{
                t().contact.form.message
              }}</label>
              <textarea
                id="contact-message"
                class="field__control field__control--area"
                rows="5"
                [attr.maxlength]="limits.message"
                [value]="message()"
                [attr.aria-invalid]="showError('message') ? 'true' : null"
                [attr.aria-describedby]="showError('message') ? 'contact-message-error' : null"
                (input)="message.set(read($event))"
                (blur)="touch('message')"
              ></textarea>
              @if (showError('message')) {
                <p class="field__error" id="contact-message-error">
                  {{ errorText(errors().message) }}
                </p>
              }
            </div>

            <!-- Honeypot: invisible to people, tempting to bots. Filled => the server drops the message. -->
            <div class="form__trap" aria-hidden="true">
              <label>
                Website
                <input
                  type="text"
                  tabindex="-1"
                  autocomplete="off"
                  [value]="website()"
                  (input)="website.set(read($event))"
                />
              </label>
            </div>

            <div class="form__actions">
              <button
                type="submit"
                class="form__send"
                [disabled]="state() === 'sending'"
                [attr.aria-busy]="state() === 'sending' ? 'true' : null"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 3 10 14" />
                  <path d="M21 3 14.5 21l-3.5-7-7-3.5L21 3Z" />
                </svg>
                {{ state() === 'sending' ? t().contact.form.sending : t().contact.form.send }}
              </button>
            </div>
          </fieldset>

          @switch (state()) {
            @case ('success') {
              <p class="form__status" role="status">{{ t().contact.form.success }}</p>
            }
            @case ('error') {
              <p class="form__status form__status--error" role="alert">
                {{ t().contact.form.error }}
                <a class="form__fallback" [href]="'mailto:' + config.contact.email">{{
                  config.contact.email
                }}</a>
              </p>
            }
            @case ('rateLimited') {
              <p class="form__status form__status--error" role="alert">
                {{ t().contact.form.rateLimited }}
              </p>
            }
          }
        </form>
      </div>
    </section>
  `,
  styles: `
    .contact {
      display: grid;
      grid-template-columns: minmax(0, 26rem) minmax(0, 1fr);
      gap: var(--space-l) var(--space-xl);
      align-items: start;
    }

    .contact__title {
      font-size: var(--step-3);
      margin-block: var(--space-s) var(--space-m);
      overflow-wrap: anywhere;
    }

    .contact__lede {
      color: var(--c-mute);
    }

    .contact__direct-heading {
      margin-block: var(--space-l) var(--space-s);
      font-weight: 400;
    }

    /* "Reach me directly" — the email card */
    .direct {
      position: relative;
      border: 1px solid var(--c-line);
      border-inline-start: 2px solid var(--c-ink);
      transition:
        border-color 300ms var(--ease),
        background 300ms var(--ease);
    }

    .direct:hover,
    .direct:focus-within {
      border-color: var(--c-ink);
      background: var(--c-paper-dim);
    }

    .direct__link {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.5rem;
      padding: 1rem 1.1rem 0.9rem;
    }

    .direct__label {
      font-size: var(--step--1);
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: var(--c-mute);
    }

    .direct__value {
      min-width: 0;
      max-width: 100%;
      overflow-wrap: anywhere;
      font-family: var(--font-display), serif;
      font-size: 1.45rem;
      font-weight: 400;
      line-height: 1.25;
    }

    .direct__copy {
      position: absolute;
      top: 0.6rem;
      inset-inline-end: 0.75rem;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.3rem 0.65rem;
      font-size: var(--step--1);
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: var(--c-mute);
      border: 1px solid var(--c-line);
      white-space: nowrap;
      transition:
        color 300ms var(--ease),
        border-color 300ms var(--ease);

      &:hover {
        color: var(--c-ink);
        border-color: var(--c-ink);
      }
    }

    /* Form */
    .form {
      display: grid;
      gap: 1.1rem;
    }

    .form__fields {
      display: grid;
      gap: 1.1rem;
      min-width: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }

    .form__row {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1.1rem;
    }

    .field {
      display: grid;
      gap: 0.4rem;
      align-content: start;
    }

    .field__label {
      font-size: var(--step--1);
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: var(--c-mute);
    }

    .field__control {
      width: 100%;
      padding: 0.6rem 0.85rem;
      font-family: var(--font-display), serif;
      font-size: 1.3rem;
      font-weight: 400;
      line-height: 1.3;
      color: var(--c-ink);
      background: transparent;
      border: 1px solid var(--c-line);
      border-radius: 0;
      transition:
        border-color 300ms var(--ease),
        background 300ms var(--ease);

      &:hover {
        border-color: color-mix(in srgb, var(--c-ink) 45%, transparent);
      }

      &:focus {
        outline: none;
        border-color: var(--c-ink);
        background: var(--c-paper-dim);
      }

      &[aria-invalid='true'] {
        border-color: var(--c-ink);
        border-inline-start-width: 3px;
      }
    }

    .field__control--area {
      min-height: 8rem;
      resize: vertical;
      line-height: 1.5;
    }

    .field__error {
      font-size: var(--step--1);
      letter-spacing: 0.04em;
      color: var(--c-ink);
    }

    .form__actions {
      display: flex;
    }

    .form__send {
      display: inline-flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.8rem 2.2rem;
      font-size: var(--step--1);
      letter-spacing: 0.28em;
      text-transform: uppercase;
      color: var(--c-paper);
      background: var(--c-ink);
      border: 1px solid var(--c-ink);
      transition:
        background var(--dur) var(--ease),
        color var(--dur) var(--ease);

      &:hover:not(:disabled) {
        background: transparent;
        color: var(--c-ink);
      }
    }

    .form__status {
      padding: 0.9rem 1.1rem;
      font-size: var(--step--1);
      color: var(--c-mute);
      border: 1px solid var(--c-line);
      border-inline-start: 2px solid var(--c-ink);
    }

    .form__status--error {
      border-inline-start-width: 4px;
      color: var(--c-ink);
    }

    .form__trap {
      position: absolute;
      inset-inline-start: -10000px;
      width: 1px;
      height: 1px;
      overflow: hidden;
    }

    .form__send:disabled {
      opacity: 0.55;
      cursor: progress;
    }

    .form__fallback {
      color: var(--c-ink);
      text-decoration: underline;
      text-underline-offset: 0.25em;
      overflow-wrap: anywhere;
    }

    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      padding: 0;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
      border: 0;
    }

    @media (max-width: 56rem) {
      .contact {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    @media (max-width: 36rem) {
      .form__row {
        grid-template-columns: minmax(0, 1fr);
      }
      .form__send {
        width: 100%;
        justify-content: center;
      }
      .direct__copy span {
        display: none;
      }
    }
  `,
})
export class ContactComponent {
  private readonly seo = inject(SeoService);
  private readonly document = inject(DOCUMENT);
  private readonly http = inject(HttpClient);

  protected readonly config = inject(APP_CONFIG);
  protected readonly limits = CONTACT_LIMITS;
  protected readonly lang = inject(LanguageService);
  protected readonly t = this.lang.dict;

  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly subject = signal('');
  protected readonly message = signal('');

  protected readonly website = signal(''); // honeypot

  /** False in the prerendered HTML; true once the app runs in the browser. */
  protected readonly hydrated = signal(false);
  protected readonly copied = signal(false);
  protected readonly state = signal<SendState>('idle');
  private readonly touched = signal<ReadonlySet<Field>>(new Set());
  private readonly submitted = signal(false);

  protected readonly errors = computed<Record<Field, FieldError>>(() => ({
    name: this.name().trim() ? null : 'required',
    email: !this.email().trim()
      ? 'required'
      : CONTACT_EMAIL_PATTERN.test(this.email().trim())
        ? null
        : 'invalidEmail',
    subject: this.subject().trim() ? null : 'required',
    message: this.message().trim() ? null : 'required',
  }));

  private copiedTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      const dict = this.t();
      this.seo.apply({
        title: dict.seo.contact.title,
        description: dict.seo.contact.description,
        path: '/contact',
        lang: this.lang.lang(),
      });
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.copiedTimer));
    afterNextRender(() => this.hydrated.set(true));
  }

  protected read(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  protected touch(field: Field): void {
    this.touched.update((current) => new Set(current).add(field));
  }

  protected showError(field: Field): boolean {
    return (this.submitted() || this.touched().has(field)) && this.errors()[field] !== null;
  }

  protected errorText(error: FieldError): string {
    const form = this.t().contact.form;
    return error === 'invalidEmail' ? form.invalidEmail : form.required;
  }

  protected async copyEmail(): Promise<void> {
    try {
      await this.document.defaultView?.navigator.clipboard.writeText(this.config.contact.email);
    } catch {
      return; // Clipboard blocked — the address is still a visible, selectable link.
    }
    this.copied.set(true);
    clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => this.copied.set(false), COPIED_RESET_MS);
  }

  /** Posts the message to the `/api/contact` Vercel Function, which forwards it to the project mailbox. */
  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);

    if (this.state() === 'sending') return;
    if (Object.values(this.errors()).some((error) => error !== null)) return;

    this.state.set('sending');
    try {
      await firstValueFrom(
        this.http.post<{ ok: true }>(ENDPOINT, {
          name: this.name().trim(),
          email: this.email().trim(),
          subject: this.subject().trim(),
          message: this.message().trim(),
          website: this.website(),
        }),
      );
      this.reset();
      this.state.set('success');
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      this.state.set(status === 429 ? 'rateLimited' : 'error');
    }
  }

  private reset(): void {
    this.name.set('');
    this.email.set('');
    this.subject.set('');
    this.message.set('');
    this.website.set('');
    this.touched.set(new Set());
    this.submitted.set(false);
  }
}
