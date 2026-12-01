import { Injectable, computed, inject } from '@angular/core';

import { createJsonListResource } from '@core/data/json-resource';
import { TrackView, parseTracksResponse, toTrackView } from '@core/models/track.model';
import { APP_CONFIG } from '@core/tokens/app-config.token';

@Injectable({ providedIn: 'root' })
export class TracksService {
  private readonly resource = createJsonListResource(
    inject(APP_CONFIG).tracksEndpoint,
    parseTracksResponse,
    'TracksService',
  );

  readonly state = this.resource.state;
  readonly isLoading = this.resource.isLoading;
  readonly hasError = this.resource.hasError;

  readonly tracks = computed<readonly TrackView[]>(() => this.resource.items().map(toTrackView));

  readonly featured = computed<TrackView | undefined>(() => this.tracks()[0]);

  load(): void {
    this.resource.load();
  }

  byId(id: number): TrackView | undefined {
    return this.tracks().find((track) => track.id === id);
  }
}
