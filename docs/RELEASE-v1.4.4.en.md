# acrho.run — Frontend v1.4.4

## Season rules in Administration

Select a season to inspect revisions, copy a draft or edit scoring, category bands and distance-based age limits. Preview changes to points and ranks before saving. Closed seasons require additional confirmation.

## Review findings

Run the analysis on a verified season. Search by runner name or ID and filter by reason. Separate checkboxes reveal missing birth years and accepted findings. Both are off by default. When a birth year is missing, the report shows how many results came from JSON imports.

The report distinguishes runners below the minimum age from cases where the birthday needs checking. Open a profile to correct a record or accept a finding with a comment. Reviewing a finding leaves the official result intact.

## Bulk category corrections

Profile edits preserve race results by default. Select individual races, one verified season or all verified seasons. The preview groups changes by year and identifies excluded seasons.

## Rollout

Install backend v1.4.4 with Flyway V48 first. See the French guides for [season rules](ADMIN-REGLEMENT.md) and [runner profiles](ADMIN-COUREURS.md). The [public privacy notice](../public/confidentialite.html#en) now explains reviews, imports, indexing and name masking in all four supported languages.
