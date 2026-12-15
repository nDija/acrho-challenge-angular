# ACRHO Challenge Angular — v1.2.4

## Automatic deployment

GitHub Actions tests and builds Angular, then publishes static files from `main` as an ARM64 image on GHCR. PiLab checks for updates every five minutes and preserves its local `maintenance.json`. GitHub needs no inbound access to PiLab.
