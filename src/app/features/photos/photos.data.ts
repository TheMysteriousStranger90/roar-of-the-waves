/**
 * Photos shown on the Photos page, grouped into year tabs.
 *
 * Every `<slug>.jpg` in `src/assets/images/photos/` is the original photo, served as is (no
 * re-encoding, so no quality loss) in the lightbox; `<slug>-thumb.webp` is a copy about 800 px wide
 * for the grid, sharp on 2× screens. The alt text is stored here in both languages, so the
 * dictionary does not grow with every new photo.
 */
export const PHOTO_IMAGE_DIR = '/assets/images/photos';

/** Original photo, shown in the lightbox. */
export const photoSrc = (slug: string): string => `${PHOTO_IMAGE_DIR}/${slug}.jpg`;

/** Grid thumbnail. */
export const photoThumb = (slug: string): string => `${PHOTO_IMAGE_DIR}/${slug}-thumb.webp`;

export interface Photo {
  readonly slug: string;
  readonly year: number;
  readonly altEn: string;
  readonly altRu: string;
  /** Intrinsic size of `<slug>-thumb.webp`, so the grid reserves its space before it loads. */
  readonly thumbWidth: number;
  readonly thumbHeight: number;
}

export interface PhotoYear {
  readonly year: number;
  readonly photos: readonly Photo[];
}

export const PHOTOS: readonly Photo[] = [
  {
    slug: '2026-portrait',
    year: 2026,
    altEn: 'Black-and-white portrait of the artist behind Roar of the Waves',
    altRu: 'Чёрно-белый портрет автора проекта Roar of the Waves',
    thumbWidth: 800,
    thumbHeight: 1075,
  },
];

/** Groups photos by year, newest year first; photos keep their order within a year. */
export function groupByYear(photos: readonly Photo[]): readonly PhotoYear[] {
  const byYear = new Map<number, Photo[]>();
  for (const photo of photos) {
    const group = byYear.get(photo.year);
    if (group) group.push(photo);
    else byYear.set(photo.year, [photo]);
  }
  return [...byYear.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, items]) => ({ year, photos: items }));
}
