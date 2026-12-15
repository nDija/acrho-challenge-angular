import { registerLocaleData } from '@angular/common';
import fr from '@angular/common/locales/fr';
import en from '@angular/common/locales/en';
import { bootstrapApplication, provideClientHydration, withNoHttpTransferCache } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { startUnlessMaintenance } from './maintenance';

for (const locale of [fr, en]) registerLocaleData(locale);

startUnlessMaintenance(() => bootstrapApplication(App, {
  providers: [
    ...appConfig.providers,
    ...(document.querySelector('[ngh]') ? [provideClientHydration(withNoHttpTransferCache())] : []),
  ],
}))
  .catch((err) => console.error(err));
