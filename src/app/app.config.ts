import {
  ApplicationConfig,
  makeStateKey,
  TransferState,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  isDevMode,
} from '@angular/core';
import { of } from 'rxjs';
import { HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';

import { LanguageService } from './core/i18n/language.service';
import { provideServiceWorker } from '@angular/service-worker';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([(request, next) => {
      const state = inject(TransferState);
      const key = makeStateKey<unknown>(request.urlWithParams);
      if (request.method !== 'GET' || !state.hasKey(key)) return next(request);
      const body = state.get(key, null);
      state.remove(key);
      return of(new HttpResponse({ body }));
    }])),
    provideAppInitializer(() => inject(LanguageService).initialize()),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
