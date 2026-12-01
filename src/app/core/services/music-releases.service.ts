import { Injectable, computed, inject } from '@angular/core';

import { createJsonListResource } from '@core/data/json-resource';
import {
  MusicGenreGroup,
  groupByGenre,
  parseMusicReleasesResponse,
} from '@core/models/music-release.model';
import { APP_CONFIG } from '@core/tokens/app-config.token';

@Injectable({ providedIn: 'root' })
export class MusicReleasesService {
  private readonly resource = createJsonListResource(
    inject(APP_CONFIG).musicEndpoint,
    parseMusicReleasesResponse,
    'MusicReleasesService',
  );

  readonly state = this.resource.state;
  readonly isLoading = this.resource.isLoading;
  readonly hasError = this.resource.hasError;

  readonly releases = this.resource.items;
  readonly byGenre = computed<readonly MusicGenreGroup[]>(() => groupByGenre(this.releases()));

  load(): void {
    this.resource.load();
  }
}
