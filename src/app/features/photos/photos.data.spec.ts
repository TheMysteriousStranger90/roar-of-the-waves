import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { PHOTOS, Photo, groupByYear, photoSrc, photoThumb } from './photos.data';

const photo = (slug: string, year: number): Photo => ({
  slug,
  year,
  altEn: slug,
  altRu: slug,
  thumbWidth: 1,
  thumbHeight: 1,
});

describe('groupByYear', () => {
  it('puts the newest year first and keeps the order within a year', () => {
    const groups = groupByYear([
      photo('a', 2025),
      photo('b', 2026),
      photo('c', 2025),
      photo('d', 2024),
    ]);
    expect(groups.map((group) => [group.year, group.photos.map((p) => p.slug)])).toEqual([
      [2026, ['b']],
      [2025, ['a', 'c']],
      [2024, ['d']],
    ]);
  });

  it('returns no groups for no photos', () => {
    expect(groupByYear([])).toEqual([]);
  });
});

/** Content checks: a typo in a slug would otherwise show a broken image on the site. */
describe('PHOTOS', () => {
  /** `/assets/…` URL → file under `src/assets/`. */
  const fileOf = (url: string): string => fileURLToPath(new URL(`../../..${url}`, import.meta.url));

  it('has unique slugs', () => {
    expect(new Set(PHOTOS.map((p) => p.slug)).size).toBe(PHOTOS.length);
  });

  it.each(PHOTOS.map((p) => [p.slug]))('%s: the photo and its thumbnail exist', (slug) => {
    expect(existsSync(fileOf(photoSrc(slug)))).toBe(true);
    expect(existsSync(fileOf(photoThumb(slug)))).toBe(true);
  });

  it('has alt text in both languages', () => {
    for (const p of PHOTOS) {
      expect(p.altEn.trim()).not.toBe('');
      expect(p.altRu.trim()).not.toBe('');
    }
  });
});
