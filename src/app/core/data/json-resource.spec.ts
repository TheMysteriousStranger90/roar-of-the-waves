// Angular's packages ship partially compiled; the JIT compiler links them for this plain-Vitest test.
import '@angular/compiler';

import { HttpClient } from '@angular/common/http';
import { Injector, runInInjectionContext } from '@angular/core';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { JsonListResource, createJsonListResource } from './json-resource';

const parseNumbers = (payload: unknown): readonly number[] => {
  if (!Array.isArray(payload)) throw new TypeError('not a list');
  return payload.filter((item): item is number => typeof item === 'number');
};

describe('createJsonListResource', () => {
  let responses: Subject<unknown>[];
  let get: ReturnType<typeof vi.fn>;
  let resource: JsonListResource<number>;

  /** Answers the latest request; HttpClient emits once and completes. */
  const respond = (value: unknown): void => {
    const response = responses.at(-1);
    response?.next(value);
    response?.complete();
  };
  const fail = (): void => responses.at(-1)?.error(new Error('HTTP 500'));

  beforeEach(() => {
    responses = [];
    get = vi.fn(() => {
      const response = new Subject<unknown>();
      responses.push(response);
      return response;
    });
    const injector = Injector.create({ providers: [{ provide: HttpClient, useValue: { get } }] });
    resource = runInInjectionContext(injector, () =>
      createJsonListResource('/assets/data/list.json', parseNumbers, 'Test'),
    );
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  it('starts idle and requests nothing until load()', () => {
    expect(resource.state()).toBe('idle');
    expect(resource.items()).toEqual([]);
    expect(get).not.toHaveBeenCalled();
  });

  it('goes through loading to ready with the parsed items', () => {
    resource.load();
    expect(get).toHaveBeenCalledWith('/assets/data/list.json');
    expect(resource.isLoading()).toBe(true);

    respond([1, 'x', 2]);
    expect(resource.state()).toBe('ready');
    expect(resource.isLoading()).toBe(false);
    expect(resource.items()).toEqual([1, 2]);
  });

  it('does not request again while loading or once loaded', () => {
    resource.load();
    resource.load();
    respond([1]);
    resource.load();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('ends in error on an HTTP failure or a malformed payload, and retries on the next load()', () => {
    resource.load();
    fail();
    expect(resource.hasError()).toBe(true);
    expect(resource.items()).toEqual([]);

    resource.load();
    respond({ not: 'a list' });
    expect(resource.hasError()).toBe(true);

    resource.load();
    respond([3]);
    expect(resource.state()).toBe('ready');
    expect(resource.items()).toEqual([3]);
    expect(get).toHaveBeenCalledTimes(3);
  });
});
