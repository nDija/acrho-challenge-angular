# ACRHO Challenge Angular — v1.4.0

## Calendar administration

- Import JSON results for a race route and review matches before publishing. Entries requiring attention appear first, followed by preselected matches and new runners.
- Compare the imported category with the category calculated for the race year and the runner’s history. Select another profile or create a local runner.
- Resolve season bib conflicts in official import reports by keeping the current number or accepting the proposed one.
- Confirm deletion of unused routes. Results and import rows prevent deletion. Race forms provide more space for names and descriptions, and route cards distinguish challenge events from other distances.

## Appearance and local preview

The acrho.org theme adds dark navigation, blue selections and orange header buttons. Server-rendered pages restore the saved theme before first paint. The local preview serves matching Caddy and Angular SSR assets from the same build.

Deploy backend v1.4.0 first. See the [calendar administration guide in French](ADMIN-CALENDRIER.md).
