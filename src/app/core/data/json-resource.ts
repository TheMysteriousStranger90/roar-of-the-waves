import { HttpClient } from '@angular/common/http';
import { Signal, computed, inject, signal } from '@angular/core';
import { catchError, map, of } from 'rxjs';

export type LoadState = 'idle' | 'loading' | 'ready' | 'error';

/** A list loaded once from a static JSON file, exposed as signals. */
export interface JsonListResource<T> {
  readonly state: Signal<LoadState>;
  readonly isLoading: Signal<boolean>;
  readonly hasError: Signal<boolean>;
  readonly items: Signal<readonly T[]>;
  /** Starts loading unless the list is already loading or loaded; after an error it retries. */
  load(): void;
}

/**
 * Creates a {@link JsonListResource}. Call it in an injection context (a field initializer of a
 * service). `parse` validates the untrusted payload and may throw: that ends in the `error` state.
 *
 * Loaded through HttpClient, so a list fetched while prerendering is handed to the browser in the
 * transfer state instead of being requested again.
 */
export function createJsonListResource<T>(
  endpoint: string,
  parse: (payload: unknown) => readonly T[],
  name: string,
): JsonListResource<T> {
  const http = inject(HttpClient);
  const items = signal<readonly T[]>([]);
  const state = signal<LoadState>('idle');

  return {
    state: state.asReadonly(),
    isLoading: computed(() => state() === 'loading'),
    hasError: computed(() => state() === 'error'),
    items: items.asReadonly(),
    load(): void {
      if (state() === 'loading' || state() === 'ready') return;
      state.set('loading');

      // Root services live as long as the app, so the request needs no teardown.
      http
        .get<unknown>(endpoint)
        .pipe(
          map(parse),
          catchError((error: unknown) => {
            console.error(`[${name}] unable to load ${endpoint}`, error);
            return of(null);
          }),
        )
        .subscribe((loaded) => {
          if (loaded === null) {
            state.set('error');
            return;
          }
          items.set(loaded);
          state.set('ready');
        });
    },
  };
}
