# acrho.run — Frontend v1.4.2

## Profiles and results

Administrators can open the runner editor from a profile or a linked import issue. The form separates identity, seasonal club and bib, race-day clubs and category corrections. Only selected results change category.

Result details show the club represented on race day. A late-season transfer preserves earlier affiliations.

## Administration

Import issues display the error type, runner and description on separate lines. Action buttons share a row and wrap on narrow screens. The runner editor and JSON upload dialog use the site's form styles.

## Deployment

Deploy backend v1.4.2 and verify V46 first. The updated PiLab script checks SSR after installation and attempts to restore the previous release on failure. Install the notification scripts on the Pi to enable ntfy alerts.
