import { inject, makeStateKey, TransferState } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import fr from '@angular/common/locales/fr';
import { HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { BootstrapContext, bootstrapApplication, provideClientHydration, withNoHttpTransferCache } from '@angular/platform-browser';
import { provideServerRendering } from '@angular/platform-server';
import { of } from 'rxjs';
import { App } from './app/app';
import { PUBLIC_PATH } from './app/public-path';

registerLocaleData(fr);

// Only anonymous data explicitly loaded by the public page handler can reach SSR.
export default function bootstrap(context: BootstrapContext, path = '/', data = new Map<string, unknown>()) {
  return bootstrapApplication(App, {
    providers: [
      provideServerRendering(),
      provideClientHydration(withNoHttpTransferCache()),
      { provide: PUBLIC_PATH, useValue: path },
      provideHttpClient(withInterceptors([(request) => {
        if (!data.has(request.url)) throw new Error('Unexpected SSR request ' + request.url);
        const body = data.get(request.url);
        inject(TransferState).set(makeStateKey(request.urlWithParams), body);
        return of(new HttpResponse({ body }));
      }])),
    ],
  }, context);
}
