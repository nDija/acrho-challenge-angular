import { renderApplication } from '@angular/platform-server';
import bootstrap from './main.server';
export { parsePath, resultPath, slug } from './app/public-path';

export function render(document: string, path: string, data: Map<string, unknown>) {
  return renderApplication(context => bootstrap(context, path, data), {
    document, url: 'https://acrho.run' + path, allowedHosts: ['acrho.run'],
  });
}
