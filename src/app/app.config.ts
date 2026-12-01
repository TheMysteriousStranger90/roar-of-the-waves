import { ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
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
    // No zone.js: state lives in signals, which tell Angular what to re-render.
    provideZonelessChangeDetection(),
    provideHttpClient(withFetch()),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withViewTransitions(),
      withInMemoryScrolling({
        scrollPositionRestoration: 'enabled',
        anchorScrolling: 'enabled',
      }),
    ),
    provideClientHydration(withNoIncrementalHydration()),
    { provide: APP_CONFIG, useValue: defaultAppConfig },
  ],
};
