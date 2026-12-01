import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { LanguageService } from '@core/services/language.service';
import { SeoService } from '@core/services/seo.service';
import { TracksService } from '@core/services/tracks.service';
import {
  CarouselImage,
  CarouselLabels,
  ImageCarouselComponent,
} from '@shared/components/image-carousel/image-carousel.component';
import { TrackCardComponent } from '@shared/components/track-card/track-card.component';
import { RevealOnScrollDirective } from '@shared/directives/reveal-on-scroll.directive';

@Component({
  selector: 'rotw-music',
  standalone: true,
  imports: [ImageCarouselComponent, RouterLink, TrackCardComponent, RevealOnScrollDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="section">
      <div class="shell">
        <p class="eyebrow">{{ t().music.eyebrow }}</p>
        <h1 class="page-title display">{{ t().music.title }}</h1>

        <div class="intro">
          <div class="note prose" rotwReveal>
            <p>{{ t().music.note }}</p>
            <p>{{ t().music.noteAlbum }}</p>
            <p>
              <a class="note__link" [routerLink]="lang.link('/ai-check')">{{
                t().aiCheck.musicLink
              }}</a>
            </p>
          </div>

          <figure class="studio" rotwReveal>
            <rotw-image-carousel
              [images]="images()"
              [labels]="imageLabels()"
              [width]="1280"
              [height]="720"
            />
          </figure>
        </div>

        @if (tracks.isLoading()) {
          <p class="state">{{ t().music.loading }}</p>
        } @else if (tracks.hasError()) {
          <p class="state" role="alert">{{ t().music.error }}</p>
        } @else {
          @for (track of tracks.tracks(); track track.id) {
            <rotw-track-card [track]="track" />
          } @empty {
            <p class="state">{{ t().music.empty }}</p>
          }
        }
      </div>
    </section>
  `,
  styles: `
    .page-title {
      font-size: var(--step-3);
      margin-block: var(--space-s) var(--space-l);
    }

    .intro {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 24rem);
      gap: var(--space-l);
      align-items: start;
      margin-bottom: var(--space-xl);
      padding-bottom: var(--space-l);
      border-bottom: 1px solid var(--c-line);
    }

    .note {
      color: var(--c-ink);
    }

    .note p + p {
      margin-top: var(--space-m);
    }

    .note__link {
      font-family: var(--font-ui);
      font-size: var(--step--1);
      letter-spacing: 0.2em;
      text-transform: uppercase;
      border-bottom: 1px solid var(--c-line);
      padding-bottom: 0.25rem;
      transition: border-color var(--dur) var(--ease);

      &:hover {
        border-color: var(--c-ink);
      }
    }

    .studio {
      margin: 0;
      margin-top: 0.5rem;
      position: sticky;
      top: calc(var(--space-l) + 4rem);
    }

    .state {
      color: var(--c-mute);
      padding-block: var(--space-l);
    }

    @media (max-width: 56rem) {
      .intro {
        grid-template-columns: 1fr;
      }

      .studio {
        order: -1;
        position: static;
        max-width: 22rem;
      }
    }
  `,
})
export class MusicComponent {
  protected readonly tracks = inject(TracksService);
  private readonly seo = inject(SeoService);

  protected readonly lang = inject(LanguageService);
  protected readonly t = this.lang.dict;

  protected readonly imageLabels = computed<CarouselLabels>(() => {
    const music = this.t().music;
    return {
      group: music.studioGroupLabel,
      previous: music.prevImageLabel,
      next: music.nextImageLabel,
    };
  });

  protected readonly images = computed<readonly CarouselImage[]>(() => [
    {
      src: 'assets/images/studio-kontakt-spotlight-piano.webp',
      alt: this.t().music.studioKontaktAlt,
    },
    {
      src: 'assets/images/studio-ableton-live.webp',
      alt: this.t().music.studioAbletonAlt,
    },
  ]);

  constructor() {
    this.tracks.load();

    effect(() => {
      const dict = this.t();
      this.seo.apply({
        title: dict.seo.music.title,
        description: dict.seo.music.description,
        path: '/music',
        lang: this.lang.lang(),
      });
    });
  }
}
