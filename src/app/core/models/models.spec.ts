import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { groupByShelf, parseBooksResponse } from './book.model';
import { groupByDecade, parseFilmsResponse } from './film.model';
import { groupByGenre, parseMusicReleasesResponse } from './music-release.model';
import { parseTracksResponse, toTrackView } from './track.model';

const readData = (file: string): unknown =>
  JSON.parse(
    readFileSync(fileURLToPath(new URL(`../../../assets/data/${file}`, import.meta.url)), 'utf8'),
  );

describe('parse*Response', () => {
  it.each([
    ['tracks', parseTracksResponse],
    ['films', parseFilmsResponse],
    ['releases', parseMusicReleasesResponse],
    ['books', parseBooksResponse],
  ] as const)('rejects a payload without "%s"', (_key, parse) => {
    expect(() => parse(null)).toThrow(TypeError);
    expect(() => parse({})).toThrow(TypeError);
    expect(() => parse({ items: [] })).toThrow(TypeError);
  });

  it('drops malformed entries and keeps valid ones', () => {
    const tracks = parseTracksResponse({
      tracks: [
        { id: 1, title: 'A | А', url: 'https://soundcloud.com/x/a' },
        { id: '2', title: 'B', url: 'https://soundcloud.com/x/b' },
        { id: 3, title: 'C' },
        null,
      ],
    });
    expect(tracks.map((track) => track.id)).toEqual([1]);

    const books = parseBooksResponse({
      books: [
        { id: 1, author: 'A', title: 'T', shelf: 'russian' },
        { id: 2, author: 'A', title: 'T', shelf: 'unknown-shelf' },
      ],
    });
    expect(books.map((book) => book.id)).toEqual([1]);
  });
});

describe('toTrackView', () => {
  it('splits a bilingual title and pads the ordinal', () => {
    const view = toTrackView({ id: 7, title: ' Eternity | Вечность ', url: 'u' }, 0);
    expect(view).toMatchObject({ titleEn: 'Eternity', titleRu: 'Вечность', ordinal: '01' });
  });

  it('falls back to the whole title when there is no Russian part', () => {
    const view = toTrackView({ id: 7, title: 'Senza parole', url: 'u' }, 11);
    expect(view).toMatchObject({ titleEn: 'Senza parole', titleRu: '', ordinal: '12' });
  });
});

describe('grouping', () => {
  it('groups films by decade in ascending order', () => {
    const groups = groupByDecade([
      { id: 1, title: 'a', year: 1957, url: '' },
      { id: 2, title: 'b', year: 1941, url: '' },
      { id: 3, title: 'c', year: 1950, url: '' },
    ]);
    expect(groups.map((group) => [group.decade, group.films.map((film) => film.id)])).toEqual([
      [1940, [2]],
      [1950, [1, 3]],
    ]);
  });

  it('groups releases by genre in first-seen order', () => {
    const groups = groupByGenre([
      { id: 1, title: 'a', genre: 'Jazz', url: '' },
      { id: 2, title: 'b', genre: 'Classical', url: '' },
      { id: 3, title: 'c', genre: 'Jazz', url: '' },
    ]);
    expect(groups.map((group) => [group.genre, group.releases.length])).toEqual([
      ['Jazz', 2],
      ['Classical', 1],
    ]);
  });

  it('groups books in the canonical shelf order and drops empty shelves', () => {
    const groups = groupByShelf([
      { id: 1, author: 'a', title: 'a', shelf: 'technical' },
      { id: 2, author: 'b', title: 'b', shelf: 'europeanAmerican' },
    ]);
    expect(groups.map((group) => group.shelf)).toEqual(['europeanAmerican', 'technical']);
  });
});

/** Content checks: a typo in the JSON would otherwise silently drop an entry from the site. */
describe('published data files', () => {
  it.each([
    ['tracks.json', 'tracks', parseTracksResponse],
    ['coordinates-films.json', 'films', parseFilmsResponse],
    ['coordinates-music.json', 'releases', parseMusicReleasesResponse],
    ['coordinates-literature.json', 'books', parseBooksResponse],
  ] as const)('%s: every entry is valid and ids are unique', (file, key, parse) => {
    const raw = readData(file) as Record<string, unknown[]>;
    const parsed = parse(raw);
    expect(parsed).toHaveLength(raw[key]?.length ?? -1);
    expect(new Set(parsed.map((item) => item.id)).size).toBe(parsed.length);
  });

  it('tracks.json: every track links to SoundCloud', () => {
    for (const track of parseTracksResponse(readData('tracks.json'))) {
      expect(track.url).toMatch(/^https:\/\/soundcloud\.com\//);
    }
  });
});
