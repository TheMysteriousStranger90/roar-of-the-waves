import { Injectable, computed, inject } from '@angular/core';

import { createJsonListResource } from '@core/data/json-resource';
import { BookShelfGroup, groupByShelf, parseBooksResponse } from '@core/models/book.model';
import { APP_CONFIG } from '@core/tokens/app-config.token';

@Injectable({ providedIn: 'root' })
export class BooksService {
  private readonly resource = createJsonListResource(
    inject(APP_CONFIG).literatureEndpoint,
    parseBooksResponse,
    'BooksService',
  );

  readonly state = this.resource.state;
  readonly isLoading = this.resource.isLoading;
  readonly hasError = this.resource.hasError;

  readonly books = this.resource.items;
  readonly byShelf = computed<readonly BookShelfGroup[]>(() => groupByShelf(this.books()));

  load(): void {
    this.resource.load();
  }
}
