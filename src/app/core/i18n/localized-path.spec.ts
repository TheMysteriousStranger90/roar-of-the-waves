import { describe, expect, it } from 'vitest';

import { langFromPath, localizePath, stripLangPrefix } from './localized-path';

describe('langFromPath', () => {
  it.each(['/ru', '/ru/', '/ru/music', '/ru?x=1', '/ru#top'])('treats %s as Russian', (path) => {
    expect(langFromPath(path)).toBe('ru');
  });

  it.each(['/', '/music', '/rules', '/russian', '/about/ru'])('treats %s as English', (path) => {
    expect(langFromPath(path)).toBe('en');
  });
});

describe('stripLangPrefix', () => {
  it.each([
    ['/ru', '/'],
    ['/ru/', '/'],
    ['/ru/music', '/music'],
    ['/ru/music?x=1', '/music?x=1'],
    ['/ru?x=1', '/?x=1'],
    ['/music', '/music'],
    ['/rules', '/rules'],
    ['/', '/'],
  ])('%s → %s', (input, expected) => {
    expect(stripLangPrefix(input)).toBe(expected);
  });
});

describe('localizePath', () => {
  it.each([
    ['/', 'ru', '/ru'],
    ['/music', 'ru', '/ru/music'],
    ['/ru/music', 'ru', '/ru/music'],
    ['/?x=1', 'ru', '/ru?x=1'],
    ['/#top', 'ru', '/ru#top'],
    ['/', 'en', '/'],
    ['/music', 'en', '/music'],
    ['/ru/music', 'en', '/music'],
    ['/ru', 'en', '/'],
  ] as const)('%s in %s → %s', (path, lang, expected) => {
    expect(localizePath(path, lang)).toBe(expected);
  });
});
