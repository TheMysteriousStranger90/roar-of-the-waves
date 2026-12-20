import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';

import { LanguageService } from '@core/services/language.service';
import { SeoService } from '@core/services/seo.service';
import { LightboxComponent, LightboxItem } from '@shared/components/lightbox/lightbox.component';
import { RevealOnScrollDirective } from '@shared/directives/reveal-on-scroll.directive';
import { TablistKeyboardDirective } from '@shared/directives/tablist-keyboard.directive';

import { PHOTOS, groupByYear, photoSrc, photoThumb } from './photos.data';

/** `src` is the full photo (lightbox); `thumb` is the small grid copy. */
interface PhotoView extends LightboxItem {
  readonly slug: string;
  /** Accessible name of the grid button that opens the photo. */
  readonly openLabel: string;
  readonly thumb: string;
  readonly thumbWidth: number;
  readonly thumbHeight: number;
}

interface YearView {
  readonly year: number;
  readonly photos: readonly PhotoView[];
}

@Component({
  selector: 'rotw-photos',
  standalone: true,
  imports: [LightboxComponent, RevealOnScrollDirective, TablistKeyboardDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="section">
      <div class="shell">
        <p class="eyebrow">{{ c().eyebrow }}</p>
        <!-- The space before <br> keeps "Past" and "and" apart in the heading text. -->
        <h1 class="page-title display">{{ c().titleLine1 }} <br />{{ c().titleLine2 }}</h1>

        @if (active(); as group) {
          <div class="tabs" role="tablist" rotwTablistKeyboard [attr.aria-label]="c().yearsLabel">
            @for (y of years(); track y.year) {
              <button
                type="button"
                class="tab"
                role="tab"
                [id]="'tab-' + y.year"
                [class.is-active]="group.year === y.year"
                [attr.aria-selected]="group.year === y.year"
                [attr.aria-controls]="'panel-' + y.year"
                [attr.tabindex]="group.year === y.year ? 0 : -1"
                (click)="select(y.year)"
              >
                {{ y.year }}
              </button>
            }
          </div>

          <div
            role="tabpanel"
            [id]="'panel-' + group.year"
            [attr.aria-labelledby]="'tab-' + group.year"
          >
            <ul class="photos" rotwReveal>
              @for (photo of group.photos; track photo.slug; let i = $index) {
                <li>
                  <button
                    type="button"
                    class="photo"
                    [attr.aria-label]="photo.openLabel"
                    (click)="viewer.open(i)"
                  >
                    <img
                      [src]="photo.thumb"
                      alt=""
                      [attr.width]="photo.thumbWidth"
                      [attr.height]="photo.thumbHeight"
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                </li>
              }
            </ul>
          </div>

          <rotw-lightbox #viewer [items]="group.photos" [labels]="c().lightbox" />
        }
      </div>
    </section>
  `,
  styles: `
    .page-title {
      font-size: var(--step-3);
      margin-block: var(--space-s) var(--space-xl);
    }

    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-l);
      margin-bottom: var(--space-l);
    }

    .tab {
      background: none;
      border: none;
      border-bottom: 1px solid transparent;
      padding: 0 0 0.4rem;
      font-family: var(--font-ui);
      font-size: var(--step--1);
      letter-spacing: 0.22em;
      text-transform: uppercase;
      font-variant-numeric: tabular-nums;
      color: var(--c-mute);
      cursor: pointer;
      transition:
        color 300ms var(--ease),
        border-color 300ms var(--ease);
    }

    .tab:hover {
      color: var(--c-ink);
    }

    .tab.is-active {
      color: var(--c-ink);
      border-bottom-color: var(--c-ink);
    }

    .photos {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      /* auto-fit collapses the empty tracks, so a short row (even a single photo) sits centred. */
      grid-template-columns: repeat(auto-fit, min(100%, 22rem));
      justify-content: center;
      gap: var(--space-m);
      align-items: start;
    }

    .photo {
      display: block;
      width: 100%;
      padding: 0;
      cursor: zoom-in;
    }

    .photo img {
      display: block;
      width: 100%;
      height: auto;
      border: 1px solid var(--c-ink);
      transition: opacity var(--dur) var(--ease);
    }

    .photo:hover img {
      opacity: 0.8;
    }

    @media (max-width: 32rem) {
      .tabs {
        gap: var(--space-m);
      }
    }
  `,
})
export class PhotosComponent {
  private readonly seo = inject(SeoService);

  protected readonly lang = inject(LanguageService);
  protected readonly c = computed(() => this.lang.dict().photos);

  protected readonly years = computed<readonly YearView[]>(() => {
    const ru = this.lang.lang() === 'ru';
    const openPhoto = this.c().openPhoto;
    return groupByYear(PHOTOS).map(({ year, photos }) => ({
      year,
      photos: photos.map((photo) => {
        const alt = ru ? photo.altRu : photo.altEn;
        return {
          slug: photo.slug,
          openLabel: openPhoto.replace('{alt}', alt),
          src: photoSrc(photo.slug),
          thumb: photoThumb(photo.slug),
          thumbWidth: photo.thumbWidth,
          thumbHeight: photo.thumbHeight,
          alt,
          caption: '',
        };
      }),
    }));
  });

  /** The selected year; `null` means the newest one. */
  private readonly selectedYear = signal<number | null>(null);

  protected readonly active = computed<YearView | undefined>(() => {
    const years = this.years();
    return years.find((y) => y.year === this.selectedYear()) ?? years[0];
  });

  constructor() {
    effect(() => {
      const dict = this.lang.dict();
      this.seo.apply({
        title: dict.seo.photos.title,
        description: dict.seo.photos.description,
        path: '/photos',
        lang: this.lang.lang(),
      });
    });
  }

  protected select(year: number): void {
    this.selectedYear.set(year);
  }
}
