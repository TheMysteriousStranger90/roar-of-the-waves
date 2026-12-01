import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface CarouselImage {
  readonly src: string;
  readonly alt: string;
}

export interface CarouselLabels {
  /** Accessible name of the image frame. */
  readonly group: string;
  readonly previous: string;
  readonly next: string;
}

const SWIPE_THRESHOLD_PX = 40;

/**
 * A small cross-fading gallery: arrow buttons, Left/Right keys on the focused frame and horizontal
 * swipes move between images (wrapping around). Only the active image is exposed to assistive tech.
 */
@Component({
  selector: 'rotw-image-carousel',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="frame"
      tabindex="0"
      role="group"
      [class.is-link]="link() !== null"
      [style.aspect-ratio]="aspectRatio()"
      [routerLink]="link()"
      [attr.aria-label]="labels().group"
      (touchstart)="onTouchStart($event)"
      (touchend)="onTouchEnd($event)"
      (keydown.arrowleft)="step(-1)"
      (keydown.arrowright)="step(1)"
    >
      @for (image of images(); track image.src; let i = $index) {
        <img
          class="img"
          [class.is-active]="i === activeIndex()"
          [src]="image.src"
          [alt]="image.alt"
          [attr.aria-hidden]="i === activeIndex() ? null : 'true'"
          [attr.width]="width()"
          [attr.height]="height()"
          loading="lazy"
          draggable="false"
        />
      }
    </div>

    @if (images().length > 1) {
      <div class="controls">
        <button
          type="button"
          class="arrow"
          (click)="step(-1)"
          [attr.aria-label]="labels().previous"
        >
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <span class="counter" aria-live="polite"
          >{{ activeIndex() + 1 }} / {{ images().length }}</span
        >

        <button type="button" class="arrow" (click)="step(1)" [attr.aria-label]="labels().next">
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .frame {
      position: relative;
      overflow: hidden;
      border: 1px solid var(--c-line);
      touch-action: pan-y;
      user-select: none;

      &.is-link {
        cursor: pointer;
      }

      &:focus-visible {
        outline-offset: 2px;
      }
    }

    .img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0;
      transition: opacity var(--dur) var(--ease);
      pointer-events: none;

      &.is-active {
        opacity: 1;
      }
    }

    .controls {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: var(--space-s);
    }

    .arrow {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.25rem;
      height: 2.25rem;
      border: 1px solid var(--c-line);
      border-radius: 50%;
      color: var(--c-ink);
      transition: border-color var(--dur) var(--ease);

      &:hover {
        border-color: var(--c-ink);
      }
    }

    .counter {
      font-size: var(--step--1);
      letter-spacing: 0.2em;
      color: var(--c-mute);
    }
  `,
})
export class ImageCarouselComponent {
  readonly images = input.required<readonly CarouselImage[]>();
  readonly labels = input.required<CarouselLabels>();
  /** Intrinsic size of the images (prevents layout shift). */
  readonly width = input.required<number>();
  readonly height = input.required<number>();
  /** CSS `aspect-ratio` of the frame. */
  readonly aspectRatio = input('16 / 9');
  /** When set, a click on the frame opens this router link. */
  readonly link = input<string | null>(null);

  protected readonly activeIndex = signal(0);
  private touchStartX = 0;

  protected step(delta: number): void {
    const count = this.images().length;
    if (count < 2) return;
    this.activeIndex.update((i) => (i + delta + count) % count);
  }

  protected onTouchStart(event: TouchEvent): void {
    this.touchStartX = event.touches[0]?.clientX ?? 0;
  }

  protected onTouchEnd(event: TouchEvent): void {
    const delta = (event.changedTouches[0]?.clientX ?? 0) - this.touchStartX;
    if (delta > SWIPE_THRESHOLD_PX) this.step(-1);
    else if (delta < -SWIPE_THRESHOLD_PX) this.step(1);
  }
}
