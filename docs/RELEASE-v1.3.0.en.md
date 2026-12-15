# ACRHO Challenge Angular — v1.3.0 (unreleased)

## Public pages and sharing

The home page, calendar, overall and category standings, and published race results support server-rendered HTML. Race results initially show the first page of the first route. Angular handles filters, pagination and runner profiles in the browser.

Existing `/?course=ID` links still work. New pages include titles, descriptions, canonical URLs and structured data. The dynamic sitemap is available at `/sitemap.xml`.

## Standings and navigation

Angular reuses server-rendered HTML on startup. Overall and category standings show the first 20 cards. The HTML also carries compact data for the entire season, so changing pages, selecting a category or including provisional runners requires no further standings request.

Angular prepares cards only for the visible page. Pagination controls become interactive when they enter the viewport. Tied runners keep the same rank across page boundaries.

## Calendar and results

The calendar receives distances with the race list. Direct links to standings and race results defer calendar statistics until the calendar opens.

Results use WebP icons, accessible labels and inline styles. When Wikimedia metadata is available, the server includes attribution and the browser preloads one image size suited to the screen. If the thumbnail fails, the page tries the larger image and then the local logo.

## Activation

Deploy the compatible backend first, then follow the [SSR guide in French](../deploy/SSR.md). Maintenance mode returns HTTP 503 on server-rendered routes.
