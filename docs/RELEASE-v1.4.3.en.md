# acrho.run — Frontend v1.4.3

## Share a results page

Each 20-entry page of results or standings now has a shareable URL. The server renders the requested rows in the initial HTML. Numbered links let readers browse results, overall standings and category standings before JavaScript loads.

The Challenge route keeps the original race URL. Other distances have their own links. For example, [page 4 of the 3.8 km race at La Berlière](https://acrho.run/resultats/2026/828-le-jogging-de-la-berliere/3800m?page=4) shows the final six results. Individual profiles still require sign-in.

## Search visibility

- Published results use `WebPage` and `ItemList`. Archived results no longer use `SportsEvent` markup.
- The homepage and the default season calendar share one canonical URL. Other seasons retain their annual calendar URLs.
- Each paginated page has its own title and canonical URL. The sitemap includes routes with results and their pages. HTML links lead to subsequent standings pages.
- The Bing verification file is served from the site root.

## Deployment and monitoring

Deploy backend v1.4.3 first to enable the full sitemap. Its address remains `https://acrho.run/sitemap.xml`. After deployment, check the [SSR output](../deploy/SSR.md) and verify the domain in Bing Webmaster Tools. Search engines decide which pages to index after crawling.
