# acrho.run — Frontend v1.4.1

## Race results

Race details open the first Challenge route even when a shorter route comes first. If none qualifies, the first available route opens. Server rendering and Angular use the same selection. A colored border and background highlight the selected route, which stays selected when filters change.

## Automatic maintenance

If HTML rendering fails and the backend cannot confirm UP status, the server returns the maintenance page with HTTP 503. Angular checks the service every 10 seconds. A 502, 503, 504, DOWN or OUT_OF_SERVICE response redirects open tabs. Unsaved form edits may be lost.

The visible maintenance page checks for recovery every 5 seconds. It waits until manual maintenance is disabled and the backend reports UP. It then reloads the requested SSR page or returns to the home page after an Angular redirect.

No Caddy or PiLab updater changes are required. See the [SSR guide](../deploy/SSR.md).
