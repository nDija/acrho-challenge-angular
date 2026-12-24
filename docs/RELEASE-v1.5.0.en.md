# acrho.run — Frontend v1.5.0

## Calendar Import

The calendar import now displays **detailed error messages** for each race that fails. Check the result after import to see any specific errors.

### Fix: Import of calendar events with duplicate legacy IDs

The import now correctly handles calendar events with the same `calendar_legacy_id` but different dates. Previously, these races were ignored or overwritten.

## Deployment

Deploy after backend v1.5.0. Check an import with multiple races - all races must appear in the UI with their correct dates.