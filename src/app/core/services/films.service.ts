import { Injectable, computed, inject } from '@angular/core';

import { createJsonListResource } from '@core/data/json-resource';
import { FilmGroup, groupByDecade, parseFilmsResponse } from '@core/models/film.model';
import { APP_CONFIG } from '@core/tokens/app-config.token';

@Injectable({ providedIn: 'root' })
export class FilmsService {
  private readonly resource = createJsonListResource(
    inject(APP_CONFIG).filmsEndpoint,
    parseFilmsResponse,
    'FilmsService',
  );

  readonly state = this.resource.state;
  readonly isLoading = this.resource.isLoading;
  readonly hasError = this.resource.hasError;

  readonly films = this.resource.items;
  readonly byDecade = computed<readonly FilmGroup[]>(() => groupByDecade(this.films()));

  load(): void {
    this.resource.load();
  }
}
