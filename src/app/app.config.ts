import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideClientHydration } from '@angular/platform-browser';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withViewTransitions,
} from '@angular/router';

import { APP_CONFIG, defaultAppConfig } from '@core/tokens/app-config.token';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withFetch()),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withViewTransitions({
        // A transition interrupted by the next navigation (fast clicks) rejects its promises with
        // an InvalidStateError; Angular 19 leaves them unhandled, so they reach the console.
        onViewTransitionCreated: ({ transition }) => {
          const ignore = (): void => undefined;
          transition.ready.catch(ignore);
          transition.finished.catch(ignore);
          transition.updateCallbackDone.catch(ignore);
        },
      }),
      withInMemoryScrolling({
        scrollPositionRestoration: 'enabled',
        anchorScrolling: 'enabled',
      }),
    ),
    provideClientHydration(),
    { provide: APP_CONFIG, useValue: defaultAppConfig },
  ],
};
